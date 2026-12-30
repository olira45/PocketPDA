import { useEffect as useCarEffect, useState as useCarState } from 'react';
import { CarDeskCockpit } from './components/CarDeskCockpit';
import { ColossalWebDock } from './components/ColossalWebDock';
import { DiagnosticsOmnitrixRoom } from './components/DiagnosticsOmnitrixRoom';
import { SettingsTargetTester } from './components/SettingsTargetTester';
import {
  ensureTinpetBooted as ensureCarTinpetBooted,
  getTinpetAuditLog,
  getTinpetRuntimeSnapshot as getCarTinpetSnapshot,
  subscribeTinpetRuntime as subscribeCarTinpetRuntime,
  switchTinpetModality,
} from './lib/tinpet-runtime';
import { Component, useEffect, useState, type ErrorInfo, type ReactNode } from 'react';
import { Link, Route, Switch, useLocation } from 'wouter';
import { ArrowLeft, BookOpen, RefreshCw } from 'lucide-react';
import FloatingWednesdayBubble from './components/FloatingWednesdayBubble';
import KidModeDesk from './components/KidModeDesk';
import { loadPdaStore, saveEducationStage, savePdaStore, toLocalDateIso, type EducationStage } from './lib/pda-db';
import { type Book } from './lib/library-db';
import Pda from './pages/Pda';
import PalmPdaSuite from './pages/PalmPdaSuite';
import Reader from './pages/Reader';
import { TvOsCockpit } from './components/TvOsCockpit';
import { TouchstoneExhibitionView } from './components/TouchstoneExhibitionView';
import { DualScreenTutorDesk } from './components/DualScreenTutorDesk';
import { I18nProvider } from './lib/i18n';
import { startLiveSyncEngine } from './lib/live-sync';
import { isKioskMode, isRunningOnTv, loadEducationStage } from './lib/pda-db';
import { scheduleBackgroundVaultUnpack } from './lib/offline-packs';
import { ThemeProvider } from './lib/theme';
import { applyPendingAppUpdate, initUpdateChecker, subscribeAppUpdate, type AppUpdateState } from './lib/update-checker';
import { recordFeatureSeconds } from './lib/usage-tracker';
import type { WednesdayActionType } from './lib/wednesday';
import { pegasusSentinel, type ForensicIntrusionReceipt } from './lib/cyber-sentinel-64';
import { WednesdayKaibaTrapModal } from './components/WednesdayKaibaTrapModal';

class ErrorBoundary extends Component<
  { children: ReactNode; resetKey: string },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('App error:', error, info.componentStack);
  }

  componentDidUpdate(prevProps: { resetKey: string }) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-[100dvh] items-center justify-center p-6 text-center">
        <div className="max-w-md rounded-3xl border border-[#e2dfd3] bg-[#fffdf7] p-8 text-[#263e37] shadow-sm">
          <h1 className="font-display text-2xl">Something went wrong</h1>
          <p className="mt-2 text-xs opacity-75">{this.state.error.message}</p>
          <button
            type="button"
            onClick={() => this.setState({ error: null })}
            className="mt-5 rounded-full bg-[#45695a] px-5 py-2.5 text-xs font-semibold text-white"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function GlobalCompanionAndTracking() {
  const [location, setLocation] = useLocation();

  useEffect(() => {
    const onAction = (ev: Event) => {
      const action = (ev as CustomEvent<WednesdayActionType>).detail;
      if (!action) return;
      if (action.type === 'navigate' && action.target === '/library') {
        setLocation('/?view=library');
        return;
      }
      if (action.type === 'navigate' && action.target.startsWith('/meridian')) {
        setLocation(action.target);
        return;
      }
      if (action.type === 'open-book-page') {
        try {
          sessionStorage.setItem('pocket-jump-page', JSON.stringify({ id: action.bookId, page: action.page }));
        } catch {}
        setLocation(`/read/${action.bookId}`);
        return;
      }
      if (location !== '/' && location !== '/pda') {
        if (action.type === 'navigate') {
          setLocation(`/?tab=${encodeURIComponent(action.target)}`);
        } else if (action.type !== 'store-updated') {
          sessionStorage.setItem('pocket-pending-wednesday-action', JSON.stringify(action));
          setLocation('/');
        }
      }
    };
    window.addEventListener('pocket-wednesday-action', onAction);
    return () => window.removeEventListener('pocket-wednesday-action', onAction);
  }, [location, setLocation]);

  // Track library/reader active usage when outside PDA home
  useEffect(() => {
    if (!location.startsWith('/library') && !location.startsWith('/read/')) return;
    let lastActive = Date.now();
    const mark = () => { lastActive = Date.now(); };
    window.addEventListener('pointerdown', mark, { passive: true });
    window.addEventListener('keydown', mark, { passive: true });
    window.addEventListener('scroll', mark, { passive: true });
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible' && Date.now() - lastActive < 60000) {
        recordFeatureSeconds('library', 5);
      }
    }, 5000);
    return () => {
      window.removeEventListener('pointerdown', mark);
      window.removeEventListener('keydown', mark);
      window.removeEventListener('scroll', mark);
      window.clearInterval(id);
    };
  }, [location]);

  return <FloatingWednesdayBubble />;
}

function NotFound() {
  return (
    <main className="grid min-h-[100dvh] place-items-center px-6 text-center">
      <div>
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#dfe5cd] text-[#557567]">
          <BookOpen size={24} />
        </div>
        <p className="mt-5 text-[11px] font-bold uppercase tracking-[.18em] text-[#71817a]">A page misplaced</p>
        <h1 className="font-display mt-2 text-4xl">Not on this shelf.</h1>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#45695a] px-5 py-3 text-sm font-semibold text-white no-underline"
        >
          <ArrowLeft size={16} /> Back to Pocket PDA
        </Link>
      </div>
    </main>
  );
}

function KidModeGuard({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const [stage, setStage] = useState<EducationStage>(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('action') === 'kid-mode') {
      saveEducationStage('kids');
      return 'kids';
    }
    return loadEducationStage();
  });
  const [books] = useState<Book[]>(() => (loadPdaStore() as { books?: Book[] }).books ?? []);
  const [notes, setNotes] = useState<ReturnType<typeof loadPdaStore>['notes']>(() => loadPdaStore().notes);

  useEffect(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('action') === 'kid-mode') {
      saveEducationStage('kids');
      setStage('kids');
    }
  }, [location]);

  useEffect(() => {
    const onStage = (ev: Event) => {
      const next = (ev as CustomEvent<EducationStage>).detail;
      if (next) setStage(next);
      else setStage(loadEducationStage());
    };
    const onStore = () => setNotes(loadPdaStore().notes);
    window.addEventListener('pocket-education-stage-changed', onStage);
    window.addEventListener('pocket-wednesday-action', onStore);
    return () => {
      window.removeEventListener('pocket-education-stage-changed', onStage);
      window.removeEventListener('pocket-wednesday-action', onStore);
    };
  }, []);

  if (stage === 'kids' && !location.startsWith('/meridian') && !location.startsWith('/library') && !location.startsWith('/read/')) {
    return (
      <KidModeDesk
        books={books}
        notes={notes}
        onSaveToNotes={(title: string, body: string, tags: string[]) => {
          const st = loadPdaStore();
          const now = Date.now();
          savePdaStore({
            ...st,
            notes: [
              { id: crypto.randomUUID(), title, body, kind: 'note', date: toLocalDateIso(), pinned: false, tags, createdAt: now, updatedAt: now },
              ...st.notes,
            ],
          });
          setNotes(loadPdaStore().notes);
        }}
        onAskWednesday={prompt => {
          window.dispatchEvent(new CustomEvent('pocket-wednesday-action', { detail: { type: 'ask', prompt } }));
        }}
      />
    );
  }
  return <>{children}</>;
}

export default function App() {
  const [carDeskActive, setCarDeskActive] = useCarState(
    () => getCarTinpetSnapshot().modality === 'CAR_DESK',
  );
  const [webDockActive, setWebDockActive] = useCarState(
    () => getCarTinpetSnapshot().modality === 'POCKET_STATION_DOCK',
  );
  const [tvCockpitActive, setTvCockpitActive] = useCarState(
    () => getCarTinpetSnapshot().modality === 'SHIELD_TV_10FT',
  );
  const [carDiagnosticsOpen, setCarDiagnosticsOpen] = useCarState(false);
  const [carAuditEntries, setCarAuditEntries] = useCarState(() => getTinpetAuditLog());
  useCarEffect(() => {
    void ensureCarTinpetBooted().then(() => {
      setCarDeskActive(getCarTinpetSnapshot().modality === 'CAR_DESK');
      setWebDockActive(getCarTinpetSnapshot().modality === 'POCKET_STATION_DOCK');
      setTvCockpitActive(getCarTinpetSnapshot().modality === 'SHIELD_TV_10FT');
    });
    return subscribeCarTinpetRuntime((snap) => {
      setCarDeskActive(snap.modality === 'CAR_DESK');
      setWebDockActive(snap.modality === 'POCKET_STATION_DOCK');
      setTvCockpitActive(snap.modality === 'SHIELD_TV_10FT');
      setCarAuditEntries(getTinpetAuditLog());
    });
  }, []);

  const [updateState, setUpdateState] = useState<AppUpdateState | null>(null);
  const [kaibaTrapReceipt, setKaibaTrapReceipt] = useState<ForensicIntrusionReceipt | null>(null);

  useEffect(() => {
    if (isRunningOnTv()) document.documentElement.classList.add('tv-mode');
    if (isKioskMode()) document.documentElement.classList.add('kiosk-mode');
    scheduleBackgroundVaultUnpack();
    if (typeof window !== 'undefined' && pegasusSentinel.isHoneypotCanaryPath(window.location.pathname)) {
      setKaibaTrapReceipt(
        pegasusSentinel.logIntrusionAndSpringTrap(
          'CANARY_HONEYPOT_DOOR',
          window.location.pathname,
          'Direct Client Canary Route Probe'
        )
      );
    }
    initUpdateChecker();
    const stopLiveSync = startLiveSyncEngine();
    const stopUpdates = subscribeAppUpdate(setUpdateState);
    return () => {
      stopLiveSync();
      stopUpdates();
    };
  }, []);

  const searchMode =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('mode')
      : null;
  if (searchMode === 'exhibition') {
    return (
      <ThemeProvider>
        <TouchstoneExhibitionView />
      </ThemeProvider>
    );
  }
  if (searchMode === 'student-board') {
    return (
      <ThemeProvider>
        <DualScreenTutorDesk isStudentWindow />
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider>
      <I18nProvider>
        <RoutedErrorBoundary>
          {updateState?.updateReady && (
            <div className="sticky top-0 z-50 border-b border-emerald-700/25 bg-[#2d4a3e] px-3 py-2 text-center text-xs font-semibold text-white shadow-sm">
              <button
                type="button"
                onClick={() => void applyPendingAppUpdate()}
                className="inline-flex items-center gap-1.5 underline decoration-white/60 underline-offset-2 hover:opacity-90"
              >
                <RefreshCw size={12} /> {updateState.bannerText}
              </button>
            </div>
          )}
          <KidModeGuard>
          <Switch>
            <Route path="/">{() => <Pda />}</Route>
            <Route path="/pocketpda">{() => <Pda />}</Route>
            <Route path="/pda">{() => <Pda />}</Route>
            <Route path="/palmpda">{() => <PalmPdaSuite />}</Route>
            <Route path="/pixipalm">{() => <PalmPdaSuite />}</Route>
            <Route path="/meridian">{() => <Pda />}</Route>
            <Route path="/meridian/:view">{() => <Pda />}</Route>
            <Route path="/library">{() => <Pda initialRoom="library" />}</Route>
            <Route path="/read/:id" component={Reader} />
            <Route component={NotFound} />
          </Switch>
          </KidModeGuard>
          <GlobalCompanionAndTracking />
          {kaibaTrapReceipt && (
            <WednesdayKaibaTrapModal
              receipt={kaibaTrapReceipt}
              isOwnerView
              onDismissOwnerOnly={() => {
                setKaibaTrapReceipt(null);
                if (typeof window !== 'undefined' && pegasusSentinel.isHoneypotCanaryPath(window.location.pathname)) {
                  window.history.replaceState({}, '', '/');
                }
              }}
            />
          )}
        </RoutedErrorBoundary>
      </I18nProvider>
    
      {carDeskActive && (
        <CarDeskCockpit
          onOpenDiagnosticsVault={() => setCarDiagnosticsOpen(true)}
          onOpenObdLab={() => {
            void switchTinpetModality('POCKET_PDA');
            if (typeof window !== 'undefined') {
              const url = new URL(window.location.href);
              url.pathname = '/';
              url.search = '?transform=obd';
              window.history.pushState({}, '', url.toString());
              window.dispatchEvent(new CustomEvent('pocket-nfc-transform-route', { detail: 'obd' }));
            }
          }}
        />
      )}
      {carDiagnosticsOpen && (
        <div className="fixed inset-0 z-[120] overflow-y-auto bg-slate-950/90 p-4 backdrop-blur-md sm:p-6">
          <div className="mx-auto max-w-3xl">
            <DiagnosticsOmnitrixRoom
              auditEntries={carAuditEntries}
              onModalityChanged={(next) => {
                void switchTinpetModality(next);
              }}
              onClose={() => setCarDiagnosticsOpen(false)}
            >
              <SettingsTargetTester
                panelBg="border-slate-800 bg-slate-900/80 text-slate-100"
                subText="text-slate-400"
                inputCls="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100"
                onStatusMessage={() => {}}
              />
            </DiagnosticsOmnitrixRoom>
          </div>
        </div>
      )}
      {webDockActive && <ColossalWebDock />}
      {tvCockpitActive && <TvOsCockpit />}
    </ThemeProvider>
  );
}
