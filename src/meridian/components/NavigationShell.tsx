import React, {useEffect, useState} from 'react';
import {AnimatePresence, motion, useReducedMotion} from '../lib/motion-shim';
import {
  ArrowLeft,
  AudioLines,
  Calendar,
  Car,
  CheckSquare,
  Cloud,
  CloudOff,
  CloudSun,
  Compass,
  FileText,
  Folder,
  HardDrive,
  Home,
  LayoutGrid,
  Lock,
  Mic,
  MicOff,
  Monitor,
  Moon,
  Navigation,
  Pause,
  PenTool,
  Play,
  ScanText,
  Search,
  SkipBack,
  SkipForward,
  Smartphone,
  Square,
  Sun,
  Tablet,
  Terminal,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import type {AccentColor, DeviceMode, NavModule, ThemePreference} from '../types/pda';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import {PWAInstallButton} from './PWAInstallButton';
import {getAccentTheme} from '../lib/accents';
import {playNavSound, playTapSound} from '../lib/haptics';
import type {StewardVoiceController} from '../hooks/useStewardVoice';
import type {ScreenReadState} from '../lib/screenReader';

export type OSView = 'start' | NavModule;

interface NavigationShellProps {
  activeView: OSView;
  canGoBack: boolean;
  onGoHome: () => void;
  onGoBack: () => void;
  onSelectModule: (m: NavModule) => void;
  onOpenSearch: () => void;
  onOpenAssistant: () => void;
  theme: ThemePreference;
  accentColor: AccentColor;
  deviceMode: DeviceMode;
  onChangeDeviceMode: (mode: DeviceMode) => void;
  soundEnabled: boolean;
  wallpaperEnabled: boolean;
  isDarkResolved: boolean;
  onToggleTheme: () => void;
  onToggleSound: () => void;
  voice: StewardVoiceController;
  screenRead: ScreenReadState;
  onReadScreen: () => void;
  onPauseReadScreen: () => void;
  onResumeReadScreen: () => void;
  onSkipReadScreen: (delta: number) => void;
  onStopReadScreen: () => void;
  syncUserEmail: string | null;
  lastSyncedAt: number | null;
  onClickSyncBadge: () => void;
  navCounts?: {
    openTasks: number;
    notes: number;
    files: number;
    events: number;
  };
  carTelemetry?: {
    speedLabel: string;
    weatherLabel: string | null;
  };
  children: React.ReactNode;
}

export const MODULE_META: Record<
  NavModule,
  {label: string; icon: React.ComponentType<{className?: string}>}
> = {
  today: {label: 'Today', icon: Compass},
  maps: {label: 'Maps & GPS', icon: Navigation},
  weather: {label: 'Weather', icon: CloudSun},
  assistant: {label: 'Steward Assistant', icon: Terminal},
  calendar: {label: 'Calendar', icon: Calendar},
  tasks: {label: 'Tasks & Habits', icon: CheckSquare},
  files: {label: 'Files & Universal Reader', icon: Folder},
  scanner: {label: 'Doc Scanner', icon: ScanText},
  notes: {label: 'Notes', icon: FileText},
  sketch: {label: 'Stylus Pad', icon: PenTool},
  voice: {label: 'Voice Memos', icon: Mic},
  contacts: {label: 'People Hub', icon: Users},
  ledger: {label: 'Expense Ledger', icon: Wallet},
  toolbox: {label: 'Toolbox', icon: Wrench},
  vault: {label: 'Secure Vault', icon: Lock},
  settings: {label: 'Sync & Settings', icon: HardDrive},
};

const TABLET_RAIL_ITEMS: Array<{
  id: OSView;
  label: string;
  icon: React.ComponentType<{className?: string}>;
}> = [
  {id: 'start', label: 'Start Screen', icon: LayoutGrid},
  {id: 'today', label: 'Today', icon: Compass},
  {id: 'maps', label: 'Maps & GPS', icon: Navigation},
  {id: 'weather', label: 'Weather', icon: CloudSun},
  {id: 'files', label: 'Files & Reader', icon: Folder},
  {id: 'scanner', label: 'Doc Scanner', icon: ScanText},
  {id: 'assistant', label: 'Steward', icon: Terminal},
  {id: 'calendar', label: 'Calendar', icon: Calendar},
  {id: 'tasks', label: 'Tasks & Habits', icon: CheckSquare},
  {id: 'notes', label: 'Notes', icon: FileText},
  {id: 'contacts', label: 'People', icon: Users},
  {id: 'ledger', label: 'Ledger', icon: Wallet},
  {id: 'voice', label: 'Voice Memos', icon: Mic},
  {id: 'sketch', label: 'Stylus Pad', icon: PenTool},
  {id: 'toolbox', label: 'Toolbox', icon: Wrench},
  {id: 'vault', label: 'Secure Vault', icon: Lock},
  {id: 'settings', label: 'Sync & Settings', icon: HardDrive},
];

const CAR_DOCK_ITEMS: Array<{
  id: OSView;
  label: string;
  icon: React.ComponentType<{className?: string}>;
}> = [
  {id: 'start', label: 'Cockpit', icon: Car},
  {id: 'maps', label: 'Maps', icon: Navigation},
  {id: 'weather', label: 'Weather', icon: CloudSun},
  {id: 'voice', label: 'Voice', icon: Mic},
  {id: 'notes', label: 'Notes', icon: FileText},
  {id: 'contacts', label: 'People', icon: Users},
  {id: 'files', label: 'Files', icon: Folder},
  {id: 'settings', label: 'Settings', icon: HardDrive},
];

const DESKTOP_SIDEBAR_SECTIONS: Array<{
  title: string;
  items: Array<{
    id: OSView;
    label: string;
    icon: React.ComponentType<{className?: string}>;
    countKey?: 'openTasks' | 'notes' | 'files' | 'events';
  }>;
}> = [
  {
    title: 'Workspace',
    items: [
      {id: 'start', label: 'Dashboard', icon: Home},
      {id: 'today', label: 'Today Briefing', icon: Compass},
      {id: 'maps', label: 'Maps & GPS', icon: Navigation},
      {id: 'weather', label: 'Weather', icon: CloudSun},
      {id: 'calendar', label: 'Calendar', icon: Calendar, countKey: 'events'},
      {id: 'tasks', label: 'Tasks & Habits', icon: CheckSquare, countKey: 'openTasks'},
    ],
  },
  {
    title: 'Capture & Library',
    items: [
      {id: 'notes', label: 'Notes', icon: FileText, countKey: 'notes'},
      {id: 'scanner', label: 'Doc Scanner', icon: ScanText},
      {id: 'files', label: 'Files & Reader', icon: Folder, countKey: 'files'},
      {id: 'sketch', label: 'Stylus Pad', icon: PenTool},
      {id: 'voice', label: 'Voice Memos', icon: Mic},
    ],
  },
  {
    title: 'Personal & Tools',
    items: [
      {id: 'contacts', label: 'People Hub', icon: Users},
      {id: 'ledger', label: 'Expense Ledger', icon: Wallet},
      {id: 'toolbox', label: 'Toolbox', icon: Wrench},
      {id: 'vault', label: 'Secure Vault', icon: Lock},
      {id: 'assistant', label: 'Steward Assistant', icon: Terminal},
      {id: 'settings', label: 'Sync & Settings', icon: HardDrive},
    ],
  },
];

const DARK_WALLPAPER_SRC = './images/meridian/metro_wallpaper_dark_1797206016665.jpg';
const LIGHT_WALLPAPER_SRC = './images/meridian/metro_wallpaper_light_1797206016710.jpg';

export const NavigationShell: React.FC<NavigationShellProps> = ({
  activeView,
  canGoBack,
  onGoHome,
  onGoBack,
  onSelectModule,
  onOpenSearch,
  onOpenAssistant,
  accentColor,
  deviceMode,
  onChangeDeviceMode,
  soundEnabled,
  wallpaperEnabled,
  isDarkResolved,
  onToggleTheme,
  onToggleSound,
  voice,
  screenRead,
  onReadScreen,
  onPauseReadScreen,
  onResumeReadScreen,
  onSkipReadScreen,
  onStopReadScreen,
  syncUserEmail,
  onClickSyncBadge,
  navCounts,
  carTelemetry,
  children,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [clock, setClock] = useState(() => new Date());
  const [wallpaperFailed, setWallpaperFailed] = useState(false);
  const isOnline = useOnlineStatus();
  const accent = getAccentTheme(accentColor);

  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setWallpaperFailed(false);
  }, [isDarkResolved]);

  const timeString = clock.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  const isPhoneMode = deviceMode === 'phone';
  const isTabletMode = deviceMode === 'tablet';
  const isWebMode = deviceMode === 'web';
  const isCarMode = deviceMode === 'car';

  const activeTitle =
    activeView === 'start'
      ? isCarMode
        ? 'Audi Q5 Cockpit'
        : isWebMode
          ? 'Dashboard'
          : 'Meridian OS'
      : MODULE_META[activeView].label;

  const wallpaperSrc = isDarkResolved ? DARK_WALLPAPER_SRC : LIGHT_WALLPAPER_SRC;
  const showStartWallpaper = !isWebMode && !isCarMode && wallpaperEnabled && activeView === 'start';

  const showFloatingVoiceBar =
    activeView !== 'assistant' &&
    (voice.isListening || voice.isSpeaking || Boolean(voice.voiceError) || Boolean(voice.lastSpokenBanner));

  const showScreenReaderBar = screenRead.status !== 'idle';

  const renderModeSwitcher = (compact = false) => (
    <div
      className="inline-flex items-center rounded-md border border-slate-200 dark:border-slate-800 bg-slate-100/90 dark:bg-slate-900 p-0.5 shrink-0"
      role="group"
      aria-label="Switch between Phone, Tablet, Web, and Car Display mode"
    >
      {(
        [
          {id: 'phone' as DeviceMode, label: 'Phone', icon: Smartphone, title: 'Phone Mode (Handheld Windows Phone OS)'},
          {id: 'tablet' as DeviceMode, label: 'Tablet', icon: Tablet, title: 'Tablet Mode (Touch Live Tiles + Rail)'},
          {id: 'web' as DeviceMode, label: 'Web', icon: Monitor, title: 'Web Mode (Desktop Computer Website)'},
          {id: 'car' as DeviceMode, label: 'Car', icon: Car, title: 'Car Display Mode (Audi Q5 Dash Cockpit)'},
        ]
      ).map((m) => {
        const Icon = m.icon;
        const active = deviceMode === m.id;
        return (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              onChangeDeviceMode(m.id);
            }}
            title={m.title}
            aria-label={m.label}
            className={`inline-flex h-7 items-center gap-1 rounded px-2 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              active
                ? `${accent.solidBg} text-white`
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {!compact && <span className="hidden xl:inline">{m.label}</span>}
          </button>
        );
      })}
    </div>
  );

  // =========================================================================
  // CAR DISPLAY MODE (2013 Audi Q5 Landscape Cockpit · Driver-Side Dock)
  // =========================================================================
  if (isCarMode) {
    return (
      <div className="flex h-screen w-full overflow-hidden bg-[#F1F5F9] dark:bg-[#05070C] text-slate-900 dark:text-slate-100">
        {/* Persistent Left Driver-Side Touch Dock (Oversized High-Contrast Targets) */}
        <aside
          aria-label="Car cockpit driver dock"
          className="flex w-[78px] sm:w-[92px] shrink-0 flex-col items-center border-r border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0A0E17] py-2.5 px-1.5 gap-1.5 overflow-y-auto"
        >
          {CAR_DOCK_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  playTapSound(soundEnabled);
                  if (item.id === 'start') onGoHome();
                  else onSelectModule(item.id);
                }}
                aria-label={item.label}
                className={`flex w-full min-h-[60px] flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[11px] font-bold transition-colors cursor-pointer shrink-0 ${
                  active
                    ? `${accent.solidBg} text-white shadow-sm`
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span className="truncate max-w-full leading-none">{item.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Right Automotive Instrument Cluster & Main Display */}
        <div className="flex flex-1 min-w-0 flex-col h-screen overflow-hidden">
          {/* Automotive Top Instrument Bar */}
          <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800/90 bg-white/95 dark:bg-[#0A0E17]/95 px-4 lg:px-6 backdrop-blur-md">
            <div className="flex min-w-0 items-center gap-3">
              {activeView !== 'start' ? (
                <button
                  type="button"
                  onClick={() => {
                    playNavSound(soundEnabled);
                    onGoHome();
                  }}
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 px-3.5 text-sm font-bold text-slate-900 dark:text-white hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Cockpit
                </button>
              ) : (
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white ${accent.solidBg}`}
                >
                  <Car className="h-5 w-5" />
                </span>
              )}
              <div className="min-w-0">
                <h1 className="truncate font-display text-base sm:text-lg font-bold tracking-tight text-slate-950 dark:text-white">
                  {activeTitle}
                </h1>
              </div>
            </div>

            {/* Center Automotive Readouts: Clock · Speed · Weather */}
            <div className="hidden md:flex items-center gap-4 font-mono tabular-nums shrink-0">
              <span className="text-xl font-bold tracking-tight text-slate-950 dark:text-white">
                {timeString}
              </span>
              {carTelemetry && (
                <>
                  <span className="h-5 w-px bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound(soundEnabled);
                      onSelectModule('maps');
                    }}
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-blue-600 dark:text-sky-400 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    <Navigation className="h-4 w-4" />
                    {carTelemetry.speedLabel}
                  </button>
                </>
              )}
              {carTelemetry?.weatherLabel && (
                <>
                  <span className="h-5 w-px bg-slate-200 dark:bg-slate-800" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => {
                      playTapSound(soundEnabled);
                      onSelectModule('weather');
                    }}
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    <CloudSun className="h-4 w-4" />
                    {carTelemetry.weatherLabel}
                  </button>
                </>
              )}
            </div>

            {/* Right Driver Controls */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={voice.togglePushToTalk}
                title={voice.isListening ? 'Stop listening' : 'Speak to Steward hands-free'}
                className={`inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  voice.isListening
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : `${accent.solidBg} ${accent.hoverBg} text-white`
                }`}
              >
                {voice.isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                <span className="hidden sm:inline">
                  {voice.isListening ? 'Listening' : 'Steward'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSound(soundEnabled);
                  if (screenRead.status === 'reading') onStopReadScreen();
                  else onReadScreen();
                }}
                aria-label="Read display aloud"
                className={`inline-flex h-11 w-11 items-center justify-center rounded-xl transition-colors cursor-pointer shrink-0 ${
                  screenRead.status !== 'idle'
                    ? 'bg-amber-600 text-white'
                    : 'border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                }`}
              >
                <AudioLines className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSound(soundEnabled);
                  onToggleTheme();
                }}
                aria-label={isDarkResolved ? 'Switch to daylight dash mode' : 'Switch to night dash mode'}
                title={isDarkResolved ? 'Daylight Dash' : 'Night Dash'}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-200 cursor-pointer shrink-0"
              >
                {isDarkResolved ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
              </button>

              <div className="hidden lg:block">{renderModeSwitcher(true)}</div>
            </div>
          </header>

          {/* Main Cockpit Display Canvas */}
          <main
            data-meridian-screen="true"
            className="flex-1 overflow-y-auto p-3.5 sm:p-5 lg:p-6"
          >
            <div className="mx-auto w-full max-w-[1440px]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`car-${activeView}`}
                  initial={prefersReducedMotion ? false : {opacity: 0, y: 6}}
                  animate={{opacity: 1, y: 0}}
                  exit={prefersReducedMotion ? undefined : {opacity: 0, y: -4}}
                  transition={{duration: 0.14, ease: [0.16, 1, 0.3, 1]}}
                >
                  {children}
                </motion.div>
              </AnimatePresence>
            </div>
          </main>
        </div>

        {/* Oversized Car Display Screen Reader Player */}
        {showScreenReaderBar && (
          <div className="fixed bottom-4 right-4 z-50 w-full max-w-lg px-3 pointer-events-none">
            <div className="pointer-events-auto rounded-2xl border-2 border-amber-500 bg-white/95 dark:bg-[#0D1322]/95 backdrop-blur-md p-4 shadow-2xl space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <AudioLines className="h-5 w-5 text-amber-500 shrink-0" />
                  <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                    {screenRead.sourceTitle}
                  </span>
                </div>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                  {screenRead.chunkIndex + 1} / {Math.max(1, screenRead.totalChunks)}
                </span>
              </div>
              <p className="line-clamp-2 text-sm text-slate-700 dark:text-slate-200 leading-snug">
                “{screenRead.currentText}”
              </p>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSkipReadScreen(-1)}
                    aria-label="Previous section"
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white cursor-pointer"
                  >
                    <SkipBack className="h-4 w-4" />
                  </button>
                  {screenRead.status === 'reading' ? (
                    <button
                      type="button"
                      onClick={onPauseReadScreen}
                      className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-amber-600 px-4 text-sm font-bold text-white cursor-pointer"
                    >
                      <Pause className="h-4 w-4" />
                      Pause
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onResumeReadScreen}
                      className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-sm font-bold text-white cursor-pointer"
                    >
                      <Play className="h-4 w-4" />
                      Resume
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSkipReadScreen(1)}
                    aria-label="Next section"
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-white cursor-pointer"
                  >
                    <SkipForward className="h-4 w-4" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={onStopReadScreen}
                  className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-4 text-sm font-bold text-slate-800 dark:text-white cursor-pointer"
                >
                  <Square className="h-3.5 w-3.5" />
                  Stop
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Oversized Car Display Voice Command HUD */}
        {showFloatingVoiceBar && !showScreenReaderBar && (
          <div className="fixed bottom-4 right-4 z-40 w-full max-w-lg px-3 pointer-events-none">
            <div className="pointer-events-auto flex items-center justify-between gap-3 rounded-2xl border-2 border-blue-500/70 bg-white/95 dark:bg-[#0D1322]/95 backdrop-blur-md p-4 shadow-2xl">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white ${
                    voice.isListening ? 'bg-red-600' : accent.solidBg
                  }`}
                >
                  {voice.isListening ? <Mic className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                    {voice.isListening
                      ? 'Steward Listening...'
                      : voice.lastSpokenBanner?.title || 'Steward'}
                  </div>
                  <div className="truncate text-xs text-slate-600 dark:text-slate-300">
                    {voice.isListening
                      ? voice.interimTranscript
                        ? `“${voice.interimTranscript}”`
                        : 'Say "open maps", "weather", "make a voice memo"...'
                      : voice.voiceError || voice.lastSpokenBanner?.body || 'Speaking aloud...'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (voice.isListening) voice.stopListening();
                  else {
                    voice.stopSpeakingNow();
                    voice.clearError();
                    voice.dismissBanner();
                  }
                }}
                className="inline-flex h-11 items-center rounded-xl bg-slate-200 dark:bg-slate-800 px-4 text-sm font-bold text-slate-900 dark:text-white cursor-pointer shrink-0"
              >
                {voice.isListening ? 'Stop' : 'Done'}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // DESKTOP COMPUTER WEB MODE (True Website Workspace for Chromebooks / PCs)
  // =========================================================================
  if (isWebMode) {
    return (
      <div className="flex min-h-screen w-full bg-[#F8FAFC] dark:bg-[#090D16] text-slate-900 dark:text-slate-100">
        {/* Persistent Desktop Navigation Sidebar */}
        <aside
          aria-label="Desktop workspace navigation"
          className="hidden md:flex w-[248px] shrink-0 flex-col border-r border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D121F] h-screen sticky top-0"
        >
          {/* Brand Header */}
          <div className="flex h-14 items-center justify-between px-5 border-b border-slate-100 dark:border-slate-800/80 shrink-0">
            <button
              type="button"
              onClick={() => {
                playNavSound(soundEnabled);
                onGoHome();
              }}
              className="flex items-center gap-2.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-md text-white font-display text-xs font-bold ${accent.solidBg}`}
              >
                M
              </span>
              <span className="font-display text-base font-bold tracking-tight text-slate-950 dark:text-white">
                Meridian
              </span>
            </button>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
              {timeString}
            </span>
          </div>

          {/* Quick Search Trigger */}
          <div className="px-3.5 pt-3 pb-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                onOpenSearch();
              }}
              className="flex h-9 w-full items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-3 text-xs text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Search className="h-3.5 w-3.5" />
                Search workspace...
              </span>
              <kbd className="font-mono text-[10px] text-slate-400">⌘K</kbd>
            </button>
          </div>

          {/* Grouped Desktop Nav Links */}
          <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-5">
            {DESKTOP_SIDEBAR_SECTIONS.map((section) => (
              <div key={section.title} className="space-y-0.5">
                <div className="px-2.5 pb-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                  {section.title}
                </div>
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const active = activeView === item.id;
                  const count = item.countKey && navCounts ? navCounts[item.countKey] : undefined;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        playTapSound(soundEnabled);
                        if (item.id === 'start') onGoHome();
                        else onSelectModule(item.id);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? `${accent.solidBg} text-white`
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-950 dark:hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 truncate">
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {typeof count === 'number' && count > 0 && (
                        <span
                          className={`font-mono text-[11px] tabular-nums ${
                            active ? 'text-white/85' : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Sidebar Footer: Live Sync Link */}
          <div className="border-t border-slate-100 dark:border-slate-800/80 p-3 space-y-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                onClickSyncBadge();
              }}
              className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                syncUserEmail
                  ? isOnline
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                  : 'border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
              }`}
            >
              {syncUserEmail ? (
                isOnline ? (
                  <Cloud className="h-4 w-4 shrink-0" />
                ) : (
                  <WifiOff className="h-4 w-4 shrink-0" />
                )
              ) : (
                <CloudOff className="h-4 w-4 shrink-0" />
              )}
              <span className="truncate flex-1 text-left">
                {syncUserEmail ? (isOnline ? 'Live Sync Active' : 'Offline Queue') : 'Link Phone & PC'}
              </span>
            </button>
          </div>
        </aside>

        {/* Right Desktop Workspace Column */}
        <div className="flex flex-1 min-w-0 flex-col min-h-screen">
          {/* Desktop Top Header Bar */}
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800/90 bg-white/95 dark:bg-[#0D121F]/95 px-4 lg:px-8 backdrop-blur-md shrink-0">
            {/* Left Breadcrumb Zone */}
            <div className="flex min-w-0 items-center gap-2.5">
              {canGoBack && activeView !== 'start' && (
                <button
                  type="button"
                  onClick={() => {
                    playNavSound(soundEnabled);
                    onGoBack();
                  }}
                  aria-label="Go back"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              )}
              <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    playNavSound(soundEnabled);
                    onGoHome();
                  }}
                  className="font-display font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer whitespace-nowrap shrink-0 md:hidden"
                >
                  Meridian
                </button>
                <span className="text-slate-300 dark:text-slate-700 md:hidden" aria-hidden="true">
                  /
                </span>
                <span className="hidden md:inline text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0">
                  Meridian
                </span>
                <span className="hidden md:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
                  /
                </span>
                <h1 className="truncate font-display text-sm sm:text-base font-semibold text-slate-950 dark:text-white">
                  {activeTitle}
                </h1>
              </nav>
            </div>

            {/* Right Desktop Controls */}
            <div className="flex items-center gap-2 shrink-0">
              {renderModeSwitcher(false)}

              <button
                type="button"
                onClick={() => {
                  playTapSound(soundEnabled);
                  if (screenRead.status === 'reading') onStopReadScreen();
                  else onReadScreen();
                }}
                title={screenRead.status === 'reading' ? 'Stop reading screen' : 'Read screen aloud'}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  screenRead.status !== 'idle'
                    ? 'bg-amber-600 text-white hover:bg-amber-700'
                    : 'border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <AudioLines className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">
                  {screenRead.status !== 'idle' ? 'Reading' : 'Read'}
                </span>
              </button>

              <button
                type="button"
                onClick={voice.togglePushToTalk}
                title={voice.isListening ? 'Stop listening' : 'Speak a command to Steward'}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  voice.isListening
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : `${accent.solidBg} ${accent.hoverBg} text-white`
                }`}
              >
                {voice.isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">
                  {voice.isListening ? 'Listening' : 'Speak'}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleSound}
                aria-label={soundEnabled ? 'Mute tactile sounds' : 'Enable tactile sounds'}
                className="hidden lg:flex h-8 w-8 items-center justify-center rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  playTapSound(soundEnabled);
                  onToggleTheme();
                }}
                aria-label={isDarkResolved ? 'Switch to light mode' : 'Switch to dark mode'}
                className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {isDarkResolved ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              <PWAInstallButton variant="compact" />
            </div>
          </header>

          {/* Desktop Main Content Viewport */}
          <main
            data-meridian-screen="true"
            className="flex-1 overflow-y-auto px-5 py-6 lg:px-8 lg:py-7"
          >
            <div className="mx-auto w-full max-w-[1380px]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`web-${activeView}`}
                  initial={prefersReducedMotion ? false : {opacity: 0, y: 6}}
                  animate={{opacity: 1, y: 0}}
                  exit={prefersReducedMotion ? undefined : {opacity: 0, y: -4}}
                  transition={{duration: 0.14, ease: [0.16, 1, 0.3, 1]}}
                >
                  {children}
                </motion.div>
              </AnimatePresence>
            </div>
          </main>
        </div>

        {/* Floating Full-Display Screen Reader Player Bar (Web Mode) */}
        {showScreenReaderBar && (
          <div className="fixed bottom-5 right-5 z-50 w-full max-w-md px-3 pointer-events-none">
            <div className="pointer-events-auto rounded-xl border border-amber-500/50 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md px-4 py-3 shadow-2xl space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <AudioLines className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                    {screenRead.sourceTitle}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                  {screenRead.chunkIndex + 1} / {Math.max(1, screenRead.totalChunks)}
                </span>
              </div>
              <p className="line-clamp-2 text-xs text-slate-600 dark:text-slate-300 leading-snug">
                “{screenRead.currentText}”
              </p>
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSkipReadScreen(-1)}
                    aria-label="Previous section"
                    className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <SkipBack className="h-3.5 w-3.5" />
                  </button>
                  {screenRead.status === 'reading' ? (
                    <button
                      type="button"
                      onClick={onPauseReadScreen}
                      className="inline-flex h-8 items-center gap-1 rounded-md bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer"
                    >
                      <Pause className="h-3.5 w-3.5" />
                      Pause
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onResumeReadScreen}
                      className="inline-flex h-8 items-center gap-1 rounded-md bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Resume
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSkipReadScreen(1)}
                    aria-label="Next section"
                    className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={onStopReadScreen}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Square className="h-3 w-3" />
                  Stop
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Floating Voice Command Bar (Web Mode) */}
        {showFloatingVoiceBar && !showScreenReaderBar && (
          <div className="fixed bottom-5 right-5 z-40 w-full max-w-md px-3 pointer-events-none">
            <div className="pointer-events-auto flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md px-4 py-3 shadow-xl">
              <div className="flex min-w-0 items-center gap-3">
                {voice.isListening ? (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-600 text-white">
                    <Mic className="h-4 w-4" />
                  </span>
                ) : voice.isSpeaking ? (
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white ${accent.solidBg}`}>
                    <Volume2 className="h-4 w-4" />
                  </span>
                ) : (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-white">
                    <Terminal className="h-4 w-4" />
                  </span>
                )}
                <div className="min-w-0">
                  {voice.isListening ? (
                    <>
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        Steward is Listening
                      </div>
                      <div className="truncate text-xs text-slate-600 dark:text-slate-300">
                        {voice.interimTranscript
                          ? `“${voice.interimTranscript}”`
                          : 'Say "scan class notes", "read the screen", "tablet mode"...'}
                      </div>
                    </>
                  ) : voice.voiceError ? (
                    <div className="text-xs font-medium text-amber-700 dark:text-amber-400">
                      {voice.voiceError}
                    </div>
                  ) : voice.lastSpokenBanner ? (
                    <>
                      <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {voice.lastSpokenBanner.title}
                      </div>
                      <div className="truncate text-xs text-slate-600 dark:text-slate-300">
                        {voice.lastSpokenBanner.body}
                      </div>
                    </>
                  ) : (
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      Steward Speaking...
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {voice.isSpeaking && (
                  <button
                    type="button"
                    onClick={voice.stopSpeakingNow}
                    className="inline-flex h-8 items-center gap-1 rounded-md bg-amber-600 px-2.5 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer"
                  >
                    <Square className="h-3 w-3 fill-white" />
                    Hush
                  </button>
                )}
                {voice.isListening ? (
                  <button
                    type="button"
                    onClick={voice.stopListening}
                    className="inline-flex h-8 items-center rounded-md bg-slate-200 dark:bg-slate-800 px-2.5 text-xs font-semibold text-slate-800 dark:text-white cursor-pointer"
                  >
                    Stop
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      voice.clearError();
                      voice.dismissBanner();
                    }}
                    aria-label="Dismiss voice banner"
                    className="flex h-8 w-8 items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // PHONE MODE (430px Handheld Chassis) & TABLET MODE (Touch Live Tiles + Rail)
  // =========================================================================
  return (
    <div
      className={`relative min-h-screen w-full ${
        isPhoneMode
          ? 'bg-slate-200 dark:bg-[#020408] sm:py-4 sm:px-4 flex justify-center'
          : 'flex flex-col bg-[#F4F5F7] dark:bg-[#05070B]'
      } text-slate-900 dark:text-slate-100`}
    >
      <div
        className={`relative flex flex-col bg-[#F4F5F7] dark:bg-[#05070B] overflow-hidden ${
          isPhoneMode
            ? 'w-full max-w-[430px] min-h-screen sm:min-h-[calc(100vh-2rem)] sm:max-h-[calc(100vh-2rem)] sm:border sm:border-slate-300 dark:sm:border-slate-800 sm:shadow-2xl'
            : 'min-h-screen w-full flex-1'
        }`}
      >
        {/* Architectural Parallax Wallpaper Layer behind Start Screen */}
        {showStartWallpaper && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-gradient-to-br from-slate-200 via-slate-100 to-blue-100 dark:from-[#070B14] dark:via-[#0B1224] dark:to-[#0A1828]"
          >
            {!wallpaperFailed && (
              <img
                src={wallpaperSrc}
                alt=""
                referrerPolicy="no-referrer"
                onError={() => setWallpaperFailed(true)}
                className="h-full w-full object-cover opacity-55 dark:opacity-50 scale-[1.02]"
              />
            )}
            <div className="absolute inset-0 bg-[#F4F5F7]/55 dark:bg-[#05070B]/58" />
          </div>
        )}

        {/* Compact Touch OS Top Status Bar */}
        <header className="sticky top-0 z-30 flex h-13 items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-900/90 bg-white/90 dark:bg-[#090C12]/90 px-3 lg:px-5 backdrop-blur-md shrink-0">
          <div className="flex min-w-0 items-center gap-2.5">
            {activeView !== 'start' ? (
              <button
                type="button"
                onClick={() => {
                  playNavSound(soundEnabled);
                  onGoHome();
                }}
                aria-label="Return to Start Screen"
                className={`flex h-8 w-8 shrink-0 items-center justify-center text-white transition-colors cursor-pointer ${accent.solidBg} ${accent.hoverBg}`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            ) : (
              <span
                className={`metro-tile-surface flex h-8 w-8 shrink-0 items-center justify-center text-white font-display text-sm font-bold ${accent.solidBg}`}
              >
                M
              </span>
            )}
            <h1 className="truncate font-display text-sm sm:text-base font-semibold tracking-tight text-slate-900 dark:text-white">
              {activeTitle}
            </h1>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {renderModeSwitcher(isPhoneMode)}

            {/* Live Sync Link Button */}
            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                onClickSyncBadge();
              }}
              title={
                syncUserEmail
                  ? `Live Sync Connected (${syncUserEmail})`
                  : 'Link Devices for Live Sync'
              }
              aria-label={syncUserEmail ? 'Live Sync Connected' : 'Link Devices for Live Sync'}
              className={`inline-flex h-8 items-center gap-1.5 px-2 text-xs font-medium transition-colors cursor-pointer ${
                syncUserEmail
                  ? isOnline
                    ? 'bg-emerald-600/12 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-600/20'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {syncUserEmail ? (
                isOnline ? (
                  <Cloud className="h-4 w-4 shrink-0" />
                ) : (
                  <WifiOff className="h-4 w-4 shrink-0" />
                )
              ) : (
                <CloudOff className="h-4 w-4 shrink-0" />
              )}
            </button>

            {/* One-Tap Read Full Display Aloud Button */}
            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                if (screenRead.status === 'reading') onStopReadScreen();
                else onReadScreen();
              }}
              aria-label={
                screenRead.status === 'reading'
                  ? 'Stop reading display aloud'
                  : 'Read current screen aloud'
              }
              title={
                screenRead.status === 'reading'
                  ? 'Stop reading display'
                  : 'Read full display aloud'
              }
              className={`inline-flex h-8 items-center gap-1 px-2 text-xs font-semibold transition-colors cursor-pointer ${
                screenRead.status !== 'idle'
                  ? 'bg-amber-600 text-white hover:bg-amber-700'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <AudioLines className="h-4 w-4" />
              {isTabletMode && (
                <span className="hidden lg:inline">
                  {screenRead.status !== 'idle' ? 'Reading' : 'Read'}
                </span>
              )}
            </button>

            {/* Global Speak-to-Steward Mic Button */}
            <button
              type="button"
              onClick={voice.togglePushToTalk}
              aria-label={voice.isListening ? 'Stop Steward voice listening' : 'Speak a command to Steward'}
              title={voice.isListening ? 'Stop listening' : 'Speak to Steward from any screen'}
              className={`inline-flex h-8 items-center gap-1 px-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                voice.isListening
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : `${accent.solidBg} ${accent.hoverBg} text-white`
              }`}
            >
              {voice.isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
              {isTabletMode && (
                <span className="hidden sm:inline">
                  {voice.isListening ? 'Listening' : 'Speak'}
                </span>
              )}
            </button>

            {isTabletMode && (
              <span className="hidden sm:inline font-mono text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums px-1">
                {timeString}
              </span>
            )}

            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                onToggleTheme();
              }}
              aria-label={isDarkResolved ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex h-8 w-8 items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {isDarkResolved ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Body Area: Tablet Mode Left Icon Rail + Main Content Canvas */}
        <div className="relative z-10 flex flex-1 min-h-0">
          {isTabletMode && (
            <aside
              aria-label="Tablet OS quick launch rail"
              className="hidden md:flex w-16 shrink-0 flex-col items-center gap-1 border-r border-slate-200/80 dark:border-slate-900/90 bg-white/80 dark:bg-[#090C12]/80 backdrop-blur-md py-3 pb-20 overflow-y-auto"
            >
              {TABLET_RAIL_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.label}
                    aria-label={item.label}
                    onClick={() => {
                      playTapSound(soundEnabled);
                      if (item.id === 'start') onGoHome();
                      else onSelectModule(item.id);
                    }}
                    className={`relative flex h-11 w-11 items-center justify-center transition-colors cursor-pointer ${
                      active
                        ? `${accent.solidBg} text-white`
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800/80 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </button>
                );
              })}
            </aside>
          )}

          {/* Main Active Display Viewport */}
          <main
            data-meridian-screen="true"
            className={`flex-1 overflow-y-auto ${
              isPhoneMode ? 'px-3.5 py-4 pb-24' : 'px-4 py-5 pb-24 lg:px-8 lg:py-7 lg:pb-24'
            }`}
          >
            <div className={isPhoneMode ? 'w-full' : 'mx-auto w-full max-w-6xl'}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`${deviceMode}-${activeView}`}
                  initial={
                    prefersReducedMotion
                      ? false
                      : {opacity: 0, x: activeView === 'start' ? -12 : 16}
                  }
                  animate={{opacity: 1, x: 0}}
                  exit={
                    prefersReducedMotion
                      ? undefined
                      : {opacity: 0, x: activeView === 'start' ? 12 : -12}
                  }
                  transition={{duration: 0.17, ease: [0.16, 1, 0.3, 1]}}
                >
                  {children}
                </motion.div>
              </AnimatePresence>
            </div>
          </main>
        </div>

        {/* Floating Full-Display Screen Reader Player Bar */}
        {showScreenReaderBar && (
          <div
            className={`${
              isPhoneMode ? 'absolute' : 'fixed'
            } bottom-17 left-0 right-0 z-50 px-3 pointer-events-none`}
          >
            <div className="pointer-events-auto mx-auto max-w-xl border border-amber-500/50 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md px-3.5 py-3 shadow-2xl space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <AudioLines className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                    {screenRead.sourceTitle}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                  {screenRead.chunkIndex + 1} / {Math.max(1, screenRead.totalChunks)}
                </span>
              </div>

              <p className="line-clamp-2 text-xs text-slate-600 dark:text-slate-300 leading-snug">
                “{screenRead.currentText}”
              </p>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSkipReadScreen(-1)}
                    aria-label="Previous section"
                    className="flex h-8 w-8 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <SkipBack className="h-3.5 w-3.5" />
                  </button>
                  {screenRead.status === 'reading' ? (
                    <button
                      type="button"
                      onClick={onPauseReadScreen}
                      className="inline-flex h-8 items-center gap-1 bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer"
                    >
                      <Pause className="h-3.5 w-3.5" />
                      Pause
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onResumeReadScreen}
                      className="inline-flex h-8 items-center gap-1 bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" />
                      Resume
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onSkipReadScreen(1)}
                    aria-label="Next section"
                    className="flex h-8 w-8 items-center justify-center border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onStopReadScreen}
                  className="inline-flex h-8 items-center gap-1 border border-slate-200 dark:border-slate-700 px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Square className="h-3 w-3" />
                  Stop
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Floating OS-Wide Live Voice Command & Confirmation HUD */}
        {showFloatingVoiceBar && !showScreenReaderBar && (
          <div
            className={`${
              isPhoneMode ? 'absolute' : 'fixed'
            } bottom-17 left-0 right-0 z-40 px-3 pointer-events-none`}
          >
            <div className="pointer-events-auto mx-auto flex max-w-xl items-center justify-between gap-3 border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md px-4 py-3 shadow-xl">
              <div className="flex min-w-0 items-center gap-3">
                {voice.isListening ? (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-red-600 text-white">
                    <Mic className="h-4 w-4" />
                  </span>
                ) : voice.isSpeaking ? (
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center text-white ${accent.solidBg}`}>
                    <Volume2 className="h-4 w-4" />
                  </span>
                ) : (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-slate-800 text-white">
                    <Terminal className="h-4 w-4" />
                  </span>
                )}

                <div className="min-w-0">
                  {voice.isListening ? (
                    <>
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        {voice.isWakeMode ? 'Steward Hands-Free Listening' : 'Steward is Listening'}
                      </div>
                      <div className="truncate text-xs text-slate-600 dark:text-slate-300">
                        {voice.interimTranscript
                          ? `“${voice.interimTranscript}”`
                          : 'Say "read the screen", "scan class notes", "web mode"...'}
                      </div>
                    </>
                  ) : voice.voiceError ? (
                    <div className="text-xs font-medium text-amber-700 dark:text-amber-400">
                      {voice.voiceError}
                    </div>
                  ) : voice.lastSpokenBanner ? (
                    <>
                      <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {voice.lastSpokenBanner.title}
                      </div>
                      <div className="truncate text-xs text-slate-600 dark:text-slate-300">
                        {voice.lastSpokenBanner.body}
                      </div>
                    </>
                  ) : (
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      Steward Speaking...
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {voice.isSpeaking && (
                  <button
                    type="button"
                    onClick={voice.stopSpeakingNow}
                    aria-label="Stop speaking"
                    className="inline-flex h-8 items-center gap-1 bg-amber-600 px-2.5 text-xs font-semibold text-white hover:bg-amber-700 cursor-pointer"
                  >
                    <Square className="h-3 w-3 fill-white" />
                    Hush
                  </button>
                )}
                {voice.isListening ? (
                  <button
                    type="button"
                    onClick={voice.stopListening}
                    className="inline-flex h-8 items-center bg-slate-200 dark:bg-slate-800 px-2.5 text-xs font-semibold text-slate-800 dark:text-white cursor-pointer"
                  >
                    Stop
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      voice.clearError();
                      voice.dismissBanner();
                    }}
                    aria-label="Dismiss voice banner"
                    className="flex h-8 w-8 items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Windows Phone / Tablet Hardware-Style Bottom Touch Navigation Bar */}
        <nav
          aria-label="OS system controls"
          className={`${
            isPhoneMode ? 'sticky bottom-0' : 'fixed bottom-0 left-0 right-0'
          } z-40 border-t border-slate-200/80 dark:border-slate-900/90 bg-white/92 dark:bg-[#090C12]/92 backdrop-blur-md pb-safe`}
        >
          <div className="mx-auto grid h-15 max-w-2xl grid-cols-4 items-center">
            <button
              type="button"
              onClick={() => {
                playNavSound(soundEnabled);
                onGoBack();
              }}
              disabled={!canGoBack && activeView === 'start'}
              aria-label="Back"
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-slate-700 dark:text-slate-200 disabled:opacity-30 transition-colors cursor-pointer active:scale-95 ${accent.hoverText}`}
            >
              <ArrowLeft className="h-5 w-5" />
              <span className="text-[11px] font-medium">Back</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playNavSound(soundEnabled);
                onGoHome();
              }}
              aria-label="Start Home Screen"
              className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer active:scale-95 ${
                activeView === 'start'
                  ? `${accent.text} ${accent.darkText}`
                  : `text-slate-700 dark:text-slate-200 ${accent.hoverText}`
              }`}
            >
              {activeView === 'start' && (
                <span className={`absolute top-0 h-[2px] w-10 ${accent.solidBg}`} />
              )}
              <LayoutGrid className="h-5 w-5" />
              <span className="text-[11px] font-medium">Start</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                onOpenSearch();
              }}
              aria-label="Universal Offline Search"
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer active:scale-95 ${accent.hoverText}`}
            >
              <Search className="h-5 w-5" />
              <span className="text-[11px] font-medium">Search</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapSound(soundEnabled);
                onOpenAssistant();
              }}
              aria-label="Summon Steward Assistant"
              className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer active:scale-95 ${
                activeView === 'assistant'
                  ? `${accent.text} ${accent.darkText}`
                  : `text-slate-700 dark:text-slate-200 ${accent.hoverText}`
              }`}
            >
              {activeView === 'assistant' && (
                <span className={`absolute top-0 h-[2px] w-10 ${accent.solidBg}`} />
              )}
              <Terminal className="h-5 w-5" />
              <span className="text-[11px] font-medium">Steward</span>
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
};
