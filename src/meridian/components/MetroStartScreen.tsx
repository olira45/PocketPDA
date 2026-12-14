import React, {useEffect, useMemo, useState} from 'react';
import {motion, useReducedMotion} from '../lib/motion-shim';
import {
  ArrowRight,
  Calendar,
  CheckSquare,
  CloudSun,
  Compass,
  FileText,
  Folder,
  HardDrive,
  Image as ImageIcon,
  Lock,
  Mic,
  Navigation,
  PenTool,
  ScanText,
  Terminal,
  Users,
  Volume2,
  VolumeX,
  Wallet,
  Wrench,
} from 'lucide-react';
import type {DeviceMode, NavModule, PDADataSnapshot, UserPreferences} from '../types/pda';
import {formatDateISO, getDailyReflection} from '../lib/seedData';
import {estimateSnapshotBytes, formatBytes} from '../lib/db';
import {ACCENT_ORDER, ACCENT_THEMES, getAccentTheme} from '../lib/accents';
import {playTapSound} from '../lib/haptics';

interface MetroStartScreenProps {
  data: PDADataSnapshot;
  isDarkResolved: boolean;
  deviceMode: DeviceMode;
  onLaunchApp: (module: NavModule) => void;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
}

interface AppDirectoryItem {
  id: NavModule;
  label: string;
  description: string;
  accentBg: string;
  icon: React.ComponentType<{className?: string}>;
}

const ALL_APPS_LIST: AppDirectoryItem[] = [
  {
    id: 'assistant',
    label: 'Assistant (Steward)',
    description: 'Non-AI offline command engine with full file & app access',
    accentBg: 'bg-[#1E293B]',
    icon: Terminal,
  },
  {
    id: 'calendar',
    label: 'Calendar',
    description: 'Monthly schedule, daily agenda & .ics export',
    accentBg: 'bg-[#3730A3]',
    icon: Calendar,
  },
  {
    id: 'contacts',
    label: 'People Hub',
    description: 'Offline directory & vCard (.vcf) import/export',
    accentBg: 'bg-[#0369A1]',
    icon: Users,
  },
  {
    id: 'ledger',
    label: 'Expense Ledger',
    description: 'Budget tracking, spending breakdown & CSV export',
    accentBg: 'bg-[#166534]',
    icon: Wallet,
  },
  {
    id: 'files',
    label: 'Files & Universal Reader',
    description: 'Open PDF, EPUB, Word, Excel, PowerPoint & all local folders',
    accentBg: 'bg-[#0F766E]',
    icon: Folder,
  },
  {
    id: 'scanner',
    label: 'Document & Notes Scanner',
    description: 'Capture class notes (480p–1080p) into Photo + Word (.docx) + editable text',
    accentBg: 'bg-[#0E7490]',
    icon: ScanText,
  },
  {
    id: 'maps',
    label: 'Maps & GPS',
    description: 'Online Google Maps directions + 100% offline car GPS & saved pins',
    accentBg: 'bg-[#0369A1]',
    icon: Navigation,
  },
  {
    id: 'notes',
    label: 'Notes',
    description: 'Markdown notebooks, checklists & offline folders',
    accentBg: 'bg-[#B45309]',
    icon: FileText,
  },
  {
    id: 'vault',
    label: 'Secure Vault',
    description: 'AES-256-GCM encrypted passwords, PINs & recovery keys',
    accentBg: 'bg-[#1E1B4B]',
    icon: Lock,
  },
  {
    id: 'sketch',
    label: 'Stylus Pad',
    description: 'Pressure-sensitive handwriting canvas & sketch archive',
    accentBg: 'bg-[#BE123C]',
    icon: PenTool,
  },
  {
    id: 'settings',
    label: 'Sync & Settings',
    description: 'Local HotSync backup, offline PWA install & theme',
    accentBg: 'bg-[#334155]',
    icon: HardDrive,
  },
  {
    id: 'tasks',
    label: 'Tasks & Habits',
    description: 'Prioritized to-dos, subtasks & 7-day habit streaks',
    accentBg: 'bg-[#047857]',
    icon: CheckSquare,
  },
  {
    id: 'today',
    label: 'Today Briefing',
    description: 'Daily overview, reflections & quick capture',
    accentBg: 'bg-[#1D4ED8]',
    icon: Compass,
  },
  {
    id: 'toolbox',
    label: 'Toolbox',
    description: 'Scientific calculator, unit converter, timer & world clock',
    accentBg: 'bg-[#475569]',
    icon: Wrench,
  },
  {
    id: 'voice',
    label: 'Voice Memos',
    description: 'Offline audio recorder with live waveform & playback',
    accentBg: 'bg-[#C2410C]',
    icon: Mic,
  },
  {
    id: 'weather',
    label: 'Weather',
    description: 'Live Google Weather forecast with automatic offline car caching',
    accentBg: 'bg-[#1D4ED8]',
    icon: CloudSun,
  },
];

const TILE_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const tileMotionProps = (index: number, reduced: boolean | null) => ({
  initial: reduced ? false : {opacity: 0, y: 14, scale: 0.97},
  animate: {opacity: 1, y: 0, scale: 1},
  transition: {
    duration: 0.24,
    delay: reduced ? 0 : index * 0.022,
    ease: TILE_EASE,
  },
  whileHover: reduced ? undefined : {y: -2},
  whileTap: reduced ? undefined : {scale: 0.975},
});

export const MetroStartScreen: React.FC<MetroStartScreenProps> = ({
  data,
  deviceMode,
  onLaunchApp,
  onUpdatePreferences,
}) => {
  const isPhoneMode = deviceMode === 'phone';
  const prefersReducedMotion = useReducedMotion();
  const [pivot, setPivot] = useState<'start' | 'apps'>('start');
  const [now, setNow] = useState(() => new Date());

  // Live Tile 3D flip states (calm staggered cycles, paused on hover)
  const [todayFlipped, setTodayFlipped] = useState(false);
  const [filesFlipped, setFilesFlipped] = useState(false);
  const [calendarFlipped, setCalendarFlipped] = useState(false);
  const [hoveredTile, setHoveredTile] = useState<string | null>(null);
  const [peoplePulseIdx, setPeoplePulseIdx] = useState<number>(-1);

  const accent = getAccentTheme(data.preferences.accentColor);
  const soundEnabled = data.preferences.soundEnabled ?? true;
  const wallpaperEnabled = data.preferences.wallpaperEnabled ?? true;

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // Calm Live Tile flip cadence
  useEffect(() => {
    if (prefersReducedMotion || pivot !== 'start') return;

    const todayTimer = window.setInterval(() => {
      setTodayFlipped((prev) => (hoveredTile === 'today' ? prev : !prev));
    }, 8500);

    const filesTimer = window.setInterval(() => {
      setFilesFlipped((prev) => (hoveredTile === 'files' ? prev : !prev));
    }, 11000);

    const calTimer = window.setInterval(() => {
      setCalendarFlipped((prev) => (hoveredTile === 'calendar' ? prev : !prev));
    }, 13500);

    const peopleTimer = window.setInterval(() => {
      setPeoplePulseIdx((prev) => (prev + 1) % 4);
    }, 2800);

    return () => {
      clearInterval(todayTimer);
      clearInterval(filesTimer);
      clearInterval(calTimer);
      clearInterval(peopleTimer);
    };
  }, [prefersReducedMotion, pivot, hoveredTile]);

  const todayISO = formatDateISO(now);

  const nextEvent = useMemo(() => {
    const upcoming = data.events
      .filter((e) => e.date >= todayISO)
      .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
    return upcoming[0] ?? null;
  }, [data.events, todayISO]);

  const upcomingCount = useMemo(
    () => data.events.filter((e) => e.date >= todayISO).length,
    [data.events, todayISO],
  );

  const openTasks = useMemo(
    () => data.tasks.filter((t) => !t.completed),
    [data.tasks],
  );

  const habitsDoneToday = useMemo(
    () => data.habits.filter((h) => h.completedDates.includes(todayISO)).length,
    [data.habits, todayISO],
  );

  const habitRatio = data.habits.length > 0 ? habitsDoneToday / data.habits.length : 0;

  const ledgerStats = useMemo(() => {
    let inc = 0;
    let exp = 0;
    data.expenses.forEach((e) => {
      if (e.type === 'income') inc += e.amount;
      else exp += e.amount;
    });
    const budget = Math.max(1, data.preferences.monthlyBudget || 1);
    const ratio = Math.min(1, exp / budget);
    const recentExp = data.expenses
      .filter((e) => e.type === 'expense')
      .slice(0, 5)
      .map((e) => e.amount);
    const maxBar = Math.max(1, ...recentExp);
    const bars = [0, 1, 2, 3, 4].map((i) => {
      const val = recentExp[i] ?? 0;
      return Math.max(18, Math.round((val / maxBar) * 100));
    });
    return {net: inc - exp, exp, ratio, bars};
  }, [data.expenses, data.preferences.monthlyBudget]);

  const latestNote = useMemo(() => {
    const sorted = [...data.notes].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt - a.updatedAt;
    });
    return sorted[0] ?? null;
  }, [data.notes]);

  const latestFile = useMemo(() => {
    const sorted = [...data.files].sort((a, b) => b.updatedAt - a.updatedAt);
    return sorted[0] ?? null;
  }, [data.files]);

  const favoriteContacts = useMemo(() => {
    const favs = data.contacts.filter((c) => c.favorite);
    return (favs.length > 0 ? favs : data.contacts).slice(0, 4);
  }, [data.contacts]);

  const totalIndexedRecords =
    data.files.length +
    data.folders.length +
    data.notes.length +
    data.tasks.length +
    data.events.length +
    data.contacts.length +
    data.expenses.length;

  const dailyReflection = useMemo(() => getDailyReflection(now), [now]);
  const dbSize = useMemo(() => formatBytes(estimateSnapshotBytes(data)), [data]);

  // Live seconds ring math for Today clock compass
  const secRadius = 21;
  const secCircumference = 2 * Math.PI * secRadius;
  const secProgress = (now.getSeconds() / 60) * secCircumference;

  // Habit ring math for Tasks tile
  const habitRadius = 18;
  const habitCircumference = 2 * Math.PI * habitRadius;
  const habitStrokeOffset = habitCircumference * (1 - habitRatio);

  const handleLaunch = (module: NavModule) => {
    playTapSound(soundEnabled);
    onLaunchApp(module);
  };

  const handlePivot = (next: 'start' | 'apps') => {
    if (next === pivot) return;
    playTapSound(soundEnabled);
    setPivot(next);
  };

  const tileGlass = (solid: string, translucent: string) =>
    wallpaperEnabled ? `${translucent} backdrop-blur-md` : solid;

  return (
    <div className="space-y-5">
      {/* Classic Windows Phone Metro Pivot Header + Personalization Strip */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-300/70 dark:border-slate-800/80 pb-3">
        <div className="flex items-baseline gap-7">
          <button
            type="button"
            onClick={() => handlePivot('start')}
            className={`relative font-display text-3xl sm:text-4xl font-semibold tracking-tight transition-colors cursor-pointer whitespace-nowrap pb-1 ${
              pivot === 'start'
                ? 'text-slate-950 dark:text-white'
                : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'
            }`}
          >
            start
            {pivot === 'start' && (
              <span
                className={`absolute bottom-0 left-0 right-0 h-[3px] ${accent.solidBg}`}
              />
            )}
          </button>
          <button
            type="button"
            onClick={() => handlePivot('apps')}
            className={`relative font-display text-3xl sm:text-4xl font-semibold tracking-tight transition-colors cursor-pointer whitespace-nowrap pb-1 ${
              pivot === 'apps'
                ? 'text-slate-950 dark:text-white'
                : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'
            }`}
          >
            all apps
            {pivot === 'apps' && (
              <span
                className={`absolute bottom-0 left-0 right-0 h-[3px] ${accent.solidBg}`}
              />
            )}
          </button>
        </div>

        {/* Accent Swatches + Wallpaper & Sound Controls */}
        <div className="flex items-center gap-3">
          <div
            className="flex items-center gap-1.5"
            role="radiogroup"
            aria-label="OS Accent Theme"
          >
            {ACCENT_ORDER.map((colorId) => {
              const cfg = ACCENT_THEMES[colorId];
              const active = (data.preferences.accentColor ?? 'cobalt') === colorId;
              return (
                <button
                  key={colorId}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  title={`${cfg.label} accent`}
                  aria-label={`Set ${cfg.label} accent`}
                  onClick={() => {
                    playTapSound(soundEnabled);
                    onUpdatePreferences({accentColor: colorId});
                  }}
                  style={{backgroundColor: cfg.swatchHex}}
                  className={`h-5 w-5 transition-transform cursor-pointer ${
                    active
                      ? 'scale-110 ring-2 ring-offset-2 ring-offset-[#F4F5F7] dark:ring-offset-[#05070B] ring-slate-900 dark:ring-white'
                      : 'opacity-75 hover:opacity-100 hover:scale-105'
                  }`}
                />
              );
            })}
          </div>

          <span className="h-4 w-px bg-slate-300 dark:bg-slate-700" aria-hidden="true" />

          <button
            type="button"
            onClick={() => {
              playTapSound(soundEnabled);
              onUpdatePreferences({wallpaperEnabled: !wallpaperEnabled});
            }}
            title={wallpaperEnabled ? 'Hide Start wallpaper' : 'Show Start wallpaper'}
            aria-label={wallpaperEnabled ? 'Hide Start wallpaper' : 'Show Start wallpaper'}
            className={`flex h-8 w-8 items-center justify-center transition-colors cursor-pointer ${
              wallpaperEnabled
                ? `${accent.text} ${accent.darkText} bg-white/80 dark:bg-slate-900/80`
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <ImageIcon className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              const next = !soundEnabled;
              onUpdatePreferences({soundEnabled: next});
              if (next) playTapSound(true);
            }}
            title={soundEnabled ? 'Mute tactile sounds' : 'Enable tactile sounds'}
            aria-label={soundEnabled ? 'Mute tactile sounds' : 'Enable tactile sounds'}
            className={`flex h-8 w-8 items-center justify-center transition-colors cursor-pointer ${
              soundEnabled
                ? `${accent.text} ${accent.darkText} bg-white/80 dark:bg-slate-900/80`
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {pivot === 'start' ? (
        /* Signature Windows Mobile / Phone Live Tile Grid */
        <div
          className={
            isPhoneMode
              ? 'grid grid-cols-2 gap-2.5 auto-rows-[126px]'
              : 'grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6 auto-rows-[136px] sm:auto-rows-[152px]'
          }
        >
          {/* 1. Today & Live Clock Wide 3D Flipping Tile (uses active OS accent color!) */}
          <motion.button
            type="button"
            onClick={() => handleLaunch('today')}
            onMouseEnter={() => setHoveredTile('today')}
            onMouseLeave={() => setHoveredTile(null)}
            {...tileMotionProps(0, prefersReducedMotion)}
            className="metro-perspective col-span-2 row-span-1 text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <div className={`metro-flip-inner ${todayFlipped ? 'is-flipped' : ''}`}>
              {/* Front Face: Live Digital Clock + Seconds Progress Compass Ring */}
              <div
                className={`metro-flip-face metro-tile-surface flex flex-col justify-between p-4 text-white overflow-hidden transition-colors ${
                  wallpaperEnabled ? accent.glassBg : accent.solidBg
                } ${accent.hoverBg}`}
              >
                {/* Architectural Meridian Arc Illustration */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 180 120"
                  className="pointer-events-none absolute -right-4 -bottom-5 h-32 w-44 opacity-15"
                >
                  <circle cx="115" cy="70" r="54" fill="none" stroke="currentColor" strokeWidth="1.2" />
                  <circle cx="115" cy="70" r="36" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="3 4" />
                  <line x1="50" y1="70" x2="175" y2="70" stroke="currentColor" strokeWidth="1" />
                  <line x1="115" y1="8" x2="115" y2="120" stroke="currentColor" strokeWidth="1" />
                  <polygon points="115,24 121,64 115,70 109,64" fill="currentColor" />
                </svg>

                <div className="relative z-10 flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-3xl sm:text-4xl font-semibold leading-none tracking-tight tabular-nums">
                      {now.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
                    </div>
                    <div className={`mt-1.5 text-xs ${accent.subtleText}`}>
                      {now.toLocaleDateString([], {
                        weekday: 'long',
                        month: 'long',
                        day: 'numeric',
                      })}
                    </div>
                  </div>

                  {/* Live Seconds Progress Ring around Compass */}
                  <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
                    <svg viewBox="0 0 50 50" className="h-12 w-12 -rotate-90">
                      <circle
                        cx="25"
                        cy="25"
                        r={secRadius}
                        fill="none"
                        stroke="rgba(255,255,255,0.22)"
                        strokeWidth="2.5"
                      />
                      <circle
                        cx="25"
                        cy="25"
                        r={secRadius}
                        fill="none"
                        stroke="#FFFFFF"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeDasharray={secCircumference}
                        strokeDashoffset={secCircumference - secProgress}
                        style={{transition: 'stroke-dashoffset 0.35s linear'}}
                      />
                    </svg>
                    <Compass className="absolute h-4 w-4 text-white" />
                  </div>
                </div>

                <div className="relative z-10 flex items-center justify-between gap-2">
                  <span className={`truncate text-xs ${accent.subtleText}`}>
                    {data.preferences.dailyFocus}
                  </span>
                  <span className="text-xs font-semibold shrink-0">Today</span>
                </div>
              </div>

              {/* Back Face: Daily Scripture / Reflection */}
              <div
                className={`metro-flip-face metro-flip-back metro-tile-surface flex flex-col justify-between p-4 text-white overflow-hidden ${accent.backFaceBg}`}
              >
                <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-white/75 font-medium">
                  <span>Daily Reflection</span>
                  <span className="font-mono">{dailyReflection.source}</span>
                </div>
                <p className="line-clamp-3 font-display text-sm leading-snug text-white">
                  “{dailyReflection.text}”
                </p>
                <div className="flex items-center justify-between text-xs text-white/85">
                  <span>{data.preferences.ownerName}</span>
                  <span className="font-semibold">Today</span>
                </div>
              </div>
            </div>
          </motion.button>

          {/* 2. Files & Universal Document Reader Wide 3D Flipping Tile */}
          <motion.button
            type="button"
            onClick={() => handleLaunch('files')}
            onMouseEnter={() => setHoveredTile('files')}
            onMouseLeave={() => setHoveredTile(null)}
            {...tileMotionProps(1, prefersReducedMotion)}
            className="metro-perspective col-span-2 row-span-1 text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <div className={`metro-flip-inner ${filesFlipped ? 'is-flipped' : ''}`}>
              {/* Front Face */}
              <div
                className={`metro-flip-face metro-tile-surface flex flex-col justify-between p-4 text-white overflow-hidden transition-colors hover:bg-[#115E59] ${tileGlass(
                  'bg-[#0F766E]',
                  'bg-[#0F766E]/88',
                )}`}
              >
                {/* Stacked Document Folio SVG Motif */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 150 110"
                  className="pointer-events-none absolute -right-2 -bottom-3 h-28 w-36 opacity-15"
                >
                  <rect x="44" y="12" width="62" height="80" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  <rect x="58" y="22" width="62" height="80" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  <line x1="70" y1="42" x2="108" y2="42" stroke="currentColor" strokeWidth="1.5" />
                  <line x1="70" y1="54" x2="104" y2="54" stroke="currentColor" strokeWidth="1.5" />
                  <line x1="70" y1="66" x2="96" y2="66" stroke="currentColor" strokeWidth="1.5" />
                </svg>

                <div className="relative z-10 flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-2xl sm:text-3xl font-semibold leading-none tabular-nums">
                      {data.files.length} files · {data.folders.length} folders
                    </div>
                    <div className="mt-1.5 text-xs text-teal-100">
                      EPUB · PDF · Word · Excel · PowerPoint · Any File
                    </div>
                  </div>
                  <Folder className="h-6 w-6 text-teal-100 shrink-0" />
                </div>

                <div className="relative z-10 flex items-center justify-between gap-2">
                  <span className="truncate text-xs text-teal-100/95">
                    {latestFile ? `Recent: ${latestFile.name}` : 'Open or drop any offline document'}
                  </span>
                  <span className="text-xs font-semibold shrink-0">Files &amp; Reader</span>
                </div>
              </div>

              {/* Back Face: Latest Indexed Document Preview */}
              <div className="metro-flip-face metro-flip-back metro-tile-surface flex flex-col justify-between bg-[#0B5A54]/95 backdrop-blur-md p-4 text-white overflow-hidden">
                <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-teal-200 font-medium">
                  <span>Universal Reader</span>
                  <span className="font-mono">
                    {latestFile ? formatBytes(latestFile.sizeBytes) : 'READY'}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="truncate font-display text-sm font-semibold text-white">
                    {latestFile ? latestFile.name : 'No files stored yet'}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-teal-100/85 leading-snug">
                    {latestFile?.textPreview
                      ? latestFile.textPreview.slice(0, 120)
                      : 'Imports PDFs, eBooks, Word docs, spreadsheets, and slides directly offline.'}
                  </p>
                </div>
                <div className="flex items-center justify-between text-xs text-teal-100">
                  <span>Auto-indexed for Steward</span>
                  <span className="font-semibold">Open Cabinet</span>
                </div>
              </div>
            </div>
          </motion.button>

          {/* 3. Steward Offline Assistant Wide Tile */}
          <motion.button
            type="button"
            onClick={() => handleLaunch('assistant')}
            {...tileMotionProps(2, prefersReducedMotion)}
            className={`metro-tile-surface col-span-2 row-span-1 relative flex flex-col justify-between text-white p-4 text-left cursor-pointer overflow-hidden transition-colors hover:bg-[#0F172A] border border-slate-700/60 ${tileGlass(
              'bg-[#162032]',
              'bg-[#162032]/90',
            )}`}
          >
            {/* Architectural Command Grid SVG */}
            <svg
              aria-hidden="true"
              viewBox="0 0 180 110"
              className="pointer-events-none absolute -right-3 -bottom-2 h-28 w-44 opacity-20"
            >
              <path
                d="M20 20 H160 M20 50 H160 M20 80 H160 M50 10 V100 M95 10 V100 M140 10 V100"
                stroke="currentColor"
                strokeWidth="0.9"
                fill="none"
              />
              <polyline
                points="28,74 52,50 76,62 108,32 146,44"
                fill="none"
                stroke="#60A5FA"
                strokeWidth="2"
              />
              <circle cx="108" cy="32" r="3.5" fill="#60A5FA" />
            </svg>

            <div className="relative z-10 flex items-start justify-between gap-2">
              <div>
                <div className="font-display text-lg font-semibold leading-tight">
                  Steward Assistant
                </div>
                <div className="mt-1 text-xs text-slate-300">
                  Non-AI · Speaks &amp; hears · Full app &amp; file control
                </div>
              </div>
              <Terminal className="h-6 w-6 text-sky-400 shrink-0" />
            </div>

            <div className="relative z-10 flex items-center justify-between gap-2 text-xs text-slate-200">
              <span className="truncate font-mono text-[11px] text-sky-200 tabular-nums">
                {totalIndexedRecords} local records indexed &amp; command-ready
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-sky-400" />
            </div>
          </motion.button>

          {/* 4. Calendar Live Agenda Wide 3D Flipping Tile */}
          <motion.button
            type="button"
            onClick={() => handleLaunch('calendar')}
            onMouseEnter={() => setHoveredTile('calendar')}
            onMouseLeave={() => setHoveredTile(null)}
            {...tileMotionProps(3, prefersReducedMotion)}
            className="metro-perspective col-span-2 row-span-1 text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <div className={`metro-flip-inner ${calendarFlipped ? 'is-flipped' : ''}`}>
              {/* Front Face */}
              <div
                className={`metro-flip-face metro-tile-surface flex flex-col justify-between p-4 text-white overflow-hidden transition-colors hover:bg-[#312E81] ${tileGlass(
                  'bg-[#3730A3]',
                  'bg-[#3730A3]/88',
                )}`}
              >
                {/* Illustrated Calendar Grid Motif */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 130 110"
                  className="pointer-events-none absolute -right-2 -bottom-3 h-28 w-32 opacity-15"
                >
                  <rect x="18" y="20" width="94" height="78" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  <line x1="18" y1="38" x2="112" y2="38" stroke="currentColor" strokeWidth="1.5" />
                  <line x1="49" y1="38" x2="49" y2="98" stroke="currentColor" strokeWidth="1" />
                  <line x1="81" y1="38" x2="81" y2="98" stroke="currentColor" strokeWidth="1" />
                  <line x1="18" y1="68" x2="112" y2="68" stroke="currentColor" strokeWidth="1" />
                  <rect x="52" y="42" width="26" height="22" fill="currentColor" />
                </svg>

                <div className="relative z-10 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs text-indigo-200 font-mono tabular-nums">
                      {nextEvent
                        ? `${nextEvent.date === todayISO ? 'Today' : nextEvent.date} · ${nextEvent.startTime}`
                        : 'No upcoming appointments'}
                    </div>
                    <div className="mt-1 truncate font-display text-lg font-semibold leading-snug">
                      {nextEvent ? nextEvent.title : 'Schedule Clear'}
                    </div>
                    {nextEvent?.location && (
                      <div className="truncate text-xs text-indigo-200">{nextEvent.location}</div>
                    )}
                  </div>
                  <Calendar className="h-6 w-6 text-indigo-200 shrink-0" />
                </div>

                <div className="relative z-10 flex items-center justify-between text-xs">
                  <span className="text-indigo-200 font-mono tabular-nums">
                    {upcomingCount} upcoming · {data.events.length} total
                  </span>
                  <span className="font-semibold">Calendar</span>
                </div>
              </div>

              {/* Back Face: Day Number Block & Appointment Notes */}
              <div className="metro-flip-face metro-flip-back metro-tile-surface flex items-center justify-between gap-4 bg-[#2A2485]/95 backdrop-blur-md p-4 text-white overflow-hidden">
                <div className="flex flex-col items-center justify-center border-r border-indigo-400/30 pr-4 shrink-0">
                  <span className="text-[11px] uppercase tracking-widest text-indigo-200">
                    {now.toLocaleDateString([], {month: 'short'})}
                  </span>
                  <span className="font-mono text-4xl font-bold leading-none tabular-nums">
                    {now.getDate()}
                  </span>
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-[11px] uppercase tracking-wider text-indigo-200">
                    Next Agenda Item
                  </div>
                  <div className="truncate font-display text-sm font-semibold">
                    {nextEvent ? nextEvent.title : 'Open Day'}
                  </div>
                  <div className="line-clamp-2 text-xs text-indigo-100/85">
                    {nextEvent?.notes || nextEvent?.location || 'Tap to plan events or export .ics.'}
                  </div>
                </div>
              </div>
            </div>
          </motion.button>

          {/* 5. Tasks & Habits Tile — Animated SVG Habit Ring */}
          <motion.button
            type="button"
            onClick={() => handleLaunch('tasks')}
            {...tileMotionProps(4, prefersReducedMotion)}
            className={`metro-tile-surface col-span-1 row-span-1 relative flex flex-col justify-between text-white p-4 text-left cursor-pointer overflow-hidden transition-colors hover:bg-[#065F46] ${tileGlass(
              'bg-[#047857]',
              'bg-[#047857]/88',
            )}`}
          >
            <div className="relative z-10 flex items-start justify-between">
              <span className="font-mono text-3xl font-semibold leading-none tabular-nums">
                {openTasks.length}
              </span>

              {/* Circular Habit Completion Ring */}
              <div className="relative flex h-11 w-11 items-center justify-center">
                <svg viewBox="0 0 44 44" className="h-11 w-11 -rotate-90">
                  <circle
                    cx="22"
                    cy="22"
                    r={habitRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.22)"
                    strokeWidth="3"
                  />
                  <circle
                    cx="22"
                    cy="22"
                    r={habitRadius}
                    fill="none"
                    stroke="#A7F3D0"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={habitCircumference}
                    strokeDashoffset={habitStrokeOffset}
                    style={{transition: 'stroke-dashoffset 0.45s ease-out'}}
                  />
                </svg>
                <CheckSquare className="absolute h-4 w-4 text-emerald-100" />
              </div>
            </div>

            <div className="relative z-10">
              <div className="text-[11px] text-emerald-100 font-mono tabular-nums">
                Habits {habitsDoneToday}/{data.habits.length}
              </div>
              <div className="text-xs font-semibold mt-0.5">Tasks &amp; Habits</div>
            </div>
          </motion.button>

          {/* 6. Notes Tile — Ruled Notebook Illustration */}
          <motion.button
            type="button"
            onClick={() => handleLaunch('notes')}
            {...tileMotionProps(5, prefersReducedMotion)}
            className={`metro-tile-surface col-span-1 row-span-1 relative flex flex-col justify-between text-white p-4 text-left cursor-pointer overflow-hidden transition-colors hover:bg-[#92400E] ${tileGlass(
              'bg-[#B45309]',
              'bg-[#B45309]/88',
            )}`}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 110 110"
              className="pointer-events-none absolute -right-2 -bottom-2 h-24 w-24 opacity-15"
            >
              <line x1="20" y1="24" x2="96" y2="24" stroke="currentColor" strokeWidth="1.5" />
              <line x1="20" y1="42" x2="96" y2="42" stroke="currentColor" strokeWidth="1.5" />
              <line x1="20" y1="60" x2="88" y2="60" stroke="currentColor" strokeWidth="1.5" />
              <line x1="20" y1="78" x2="72" y2="78" stroke="currentColor" strokeWidth="1.5" />
              <line x1="34" y1="12" x2="34" y2="98" stroke="currentColor" strokeWidth="1.2" />
            </svg>

            <div className="relative z-10 flex items-start justify-between">
              <span className="font-mono text-3xl font-semibold leading-none tabular-nums">
                {data.notes.length}
              </span>
              <FileText className="h-5 w-5 text-amber-200" />
            </div>
            <div className="relative z-10 min-w-0">
              <div className="truncate text-[11px] text-amber-100">
                {latestNote ? latestNote.title : 'Write a note'}
              </div>
              <div className="text-xs font-semibold mt-0.5">Notes</div>
            </div>
          </motion.button>

          {/* 7. People Hub Tile — Classic Animated 2x2 Flipping Mosaic */}
          <motion.button
            type="button"
            onClick={() => handleLaunch('contacts')}
            {...tileMotionProps(6, prefersReducedMotion)}
            className={`metro-tile-surface col-span-1 row-span-1 relative flex flex-col justify-between text-white p-4 text-left cursor-pointer overflow-hidden transition-colors hover:bg-[#075985] ${tileGlass(
              'bg-[#0369A1]',
              'bg-[#0369A1]/88',
            )}`}
          >
            <div className="grid grid-cols-2 gap-1.5 w-16">
              {favoriteContacts.map((c, idx) => {
                const isFlipped = !prefersReducedMotion && peoplePulseIdx === idx;
                const initials = `${c.firstName.charAt(0)}${c.lastName.charAt(0)}`.toUpperCase();
                return (
                  <div key={c.id} className="metro-perspective h-7 w-7">
                    <div className={`metro-flip-inner ${isFlipped ? 'is-flipped' : ''}`}>
                      <span className="metro-flip-face flex items-center justify-center bg-sky-950/60 font-mono text-[10px] font-semibold text-white">
                        {initials}
                      </span>
                      <span className="metro-flip-face metro-flip-back flex items-center justify-center bg-sky-300 font-mono text-[9px] font-bold text-sky-950">
                        {c.firstName.slice(0, 3).toUpperCase()}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex items-end justify-between">
              <span className="text-xs font-semibold">People</span>
              <span className="font-mono text-xs text-sky-200 tabular-nums">
                {data.contacts.length}
              </span>
            </div>
          </motion.button>

          {/* 8. Expense Ledger Tile — Live Mini Sparkline & Budget Gauge */}
          <motion.button
            type="button"
            onClick={() => handleLaunch('ledger')}
            {...tileMotionProps(7, prefersReducedMotion)}
            className={`metro-tile-surface col-span-1 row-span-1 relative flex flex-col justify-between text-white p-4 text-left cursor-pointer overflow-hidden transition-colors hover:bg-[#14532D] ${tileGlass(
              'bg-[#166534]',
              'bg-[#166534]/88',
            )}`}
          >
            <div className="flex items-start justify-between gap-2">
              <Wallet className="h-5 w-5 text-green-200" />
              {/* 5-Bar Spending Sparkline */}
              <div className="flex h-7 items-end gap-1" aria-hidden="true">
                {ledgerStats.bars.map((pct, i) => (
                  <span
                    key={i}
                    style={{height: `${pct}%`}}
                    className="w-1.5 bg-green-200/75"
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="font-mono text-lg font-semibold leading-tight tabular-nums truncate">
                {ledgerStats.net < 0 ? '-' : ''}
                {data.preferences.currencySymbol}
                {Math.abs(ledgerStats.net).toFixed(0)}
              </div>
              <div className="h-1 w-full bg-green-950/60 overflow-hidden">
                <div
                  className="h-full bg-green-300"
                  style={{width: `${Math.round(ledgerStats.ratio * 100)}%`}}
                />
              </div>
              <div className="text-xs font-semibold">Ledger</div>
            </div>
          </motion.button>

          {/* 9. Stylus Pad Tile — Calligraphic Ink Curve Illustration */}
          <motion.button
            type="button"
            onClick={() => handleLaunch('sketch')}
            {...tileMotionProps(8, prefersReducedMotion)}
            className={`metro-tile-surface col-span-1 row-span-1 relative flex flex-col justify-between text-white p-4 text-left cursor-pointer overflow-hidden transition-colors hover:bg-[#9F1239] ${tileGlass(
              'bg-[#BE123C]',
              'bg-[#BE123C]/88',
            )}`}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 120 100"
              className="pointer-events-none absolute -right-1 bottom-1 h-24 w-28 opacity-25"
            >
              <path
                d="M12 78 C 32 22, 58 92, 82 40 C 92 18, 102 36, 110 26"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
            <div className="relative z-10 flex items-start justify-between">
              <PenTool className="h-6 w-6 text-rose-100" />
              <span className="font-mono text-xs text-rose-200 tabular-nums">
                {data.sketches.length}
              </span>
            </div>
            <div className="relative z-10 text-xs font-semibold">Stylus Pad</div>
          </motion.button>

          {/* 10. Voice Memos Tile — Acoustic Waveform Illustration */}
          <motion.button
            type="button"
            onClick={() => handleLaunch('voice')}
            {...tileMotionProps(9, prefersReducedMotion)}
            className={`metro-tile-surface col-span-1 row-span-1 relative flex flex-col justify-between text-white p-4 text-left cursor-pointer overflow-hidden transition-colors hover:bg-[#9A3412] ${tileGlass(
              'bg-[#C2410C]',
              'bg-[#C2410C]/88',
            )}`}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 110 60"
              className="pointer-events-none absolute right-2 bottom-7 h-12 w-24 opacity-25"
            >
              {[10, 22, 34, 46, 58, 70, 82, 94].map((x, idx) => {
                const h = [14, 30, 44, 24, 48, 34, 18, 28][idx];
                return (
                  <rect
                    key={x}
                    x={x}
                    y={(60 - h) / 2}
                    width="5"
                    height={h}
                    rx="2.5"
                    fill="currentColor"
                  />
                );
              })}
            </svg>
            <div className="relative z-10 flex items-start justify-between">
              <Mic className="h-6 w-6 text-orange-100" />
              <span className="font-mono text-xs text-orange-200 tabular-nums">
                {data.voiceMemos.length}
              </span>
            </div>
            <div className="relative z-10 text-xs font-semibold">Voice Memos</div>
          </motion.button>

          {/* 11. Toolbox Tile — Vernier Precision Gauge Illustration */}
          <motion.button
            type="button"
            onClick={() => handleLaunch('toolbox')}
            {...tileMotionProps(10, prefersReducedMotion)}
            className={`metro-tile-surface col-span-1 row-span-1 relative flex flex-col justify-between text-white p-4 text-left cursor-pointer overflow-hidden transition-colors hover:bg-[#334155] ${tileGlass(
              'bg-[#475569]',
              'bg-[#475569]/88',
            )}`}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 100 100"
              className="pointer-events-none absolute -right-3 -top-3 h-24 w-24 opacity-20"
            >
              <circle cx="65" cy="35" r="32" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" />
              <circle cx="65" cy="35" r="18" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            <Wrench className="relative z-10 h-6 w-6 text-slate-200" />
            <div className="relative z-10">
              <div className="text-[11px] text-slate-200">Calc · Units · Timer</div>
              <div className="text-xs font-semibold mt-0.5">Toolbox</div>
            </div>
          </motion.button>

          {/* 12. Secure Vault Tile — Cryptographic Dial Illustration */}
          <motion.button
            type="button"
            onClick={() => handleLaunch('vault')}
            {...tileMotionProps(11, prefersReducedMotion)}
            className={`metro-tile-surface col-span-1 row-span-1 relative flex flex-col justify-between text-white p-4 text-left cursor-pointer overflow-hidden transition-colors hover:bg-[#17143A] ${tileGlass(
              'bg-[#1E1B4B]',
              'bg-[#1E1B4B]/90',
            )}`}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 110 110"
              className="pointer-events-none absolute -right-4 -bottom-4 h-28 w-28 opacity-20"
            >
              <circle cx="66" cy="66" r="36" fill="none" stroke="currentColor" strokeWidth="2" />
              <circle cx="66" cy="66" r="24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 5" />
              <circle cx="66" cy="66" r="8" fill="currentColor" />
            </svg>
            <Lock className="relative z-10 h-6 w-6 text-indigo-200" />
            <div className="relative z-10">
              <div className="text-[11px] text-indigo-200">
                {data.vaultBundle ? 'AES-256 Locked' : 'Tap to Setup'}
              </div>
              <div className="text-xs font-semibold mt-0.5">Secure Vault</div>
            </div>
          </motion.button>

          {/* 13. Document & Class Notes Scanner Wide Tile — Optical Viewfinder Motif */}
          <motion.button
            type="button"
            onClick={() => handleLaunch('scanner')}
            {...tileMotionProps(12, prefersReducedMotion)}
            className={`metro-tile-surface col-span-2 row-span-1 relative flex flex-col justify-between text-white p-4 text-left cursor-pointer overflow-hidden transition-colors hover:bg-[#155E75] ${tileGlass(
              'bg-[#0E7490]',
              'bg-[#0E7490]/90',
            )}`}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 160 110"
              className="pointer-events-none absolute -right-2 -bottom-2 h-28 w-40 opacity-20"
            >
              <path d="M40 22 H22 V40 M120 22 H138 V40 M40 88 H22 V70 M120 88 H138 V70" fill="none" stroke="currentColor" strokeWidth="2.2" />
              <line x1="28" y1="55" x2="132" y2="55" stroke="#67E8F9" strokeWidth="2" />
              <line x1="48" y1="38" x2="112" y2="38" stroke="currentColor" strokeWidth="1.3" />
              <line x1="48" y1="72" x2="96" y2="72" stroke="currentColor" strokeWidth="1.3" />
            </svg>
            <div className="relative z-10 flex items-start justify-between gap-2">
              <div>
                <div className="font-display text-base font-semibold">
                  Document &amp; Notes Scanner
                </div>
                <div className="mt-1 text-xs text-cyan-100 font-mono">
                  {data.preferences.captureResolution ?? '1080p'} · {data.preferences.refreshRateTarget ?? 90}Hz · Photo + Word (.docx)
                </div>
              </div>
              <ScanText className="h-6 w-6 text-cyan-100 shrink-0" />
            </div>
            <div className="relative z-10 flex items-center justify-between text-xs text-cyan-50">
              <span>Scan paper notes into picture &amp; editable text</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </div>
          </motion.button>

          {/* 14. Maps & GPS Live Tile */}
          <motion.button
            type="button"
            onClick={() => handleLaunch('maps')}
            {...tileMotionProps(13, prefersReducedMotion)}
            className={`metro-tile-surface col-span-2 row-span-1 relative flex flex-col justify-between text-white p-4 text-left cursor-pointer overflow-hidden transition-colors hover:bg-[#075985] ${tileGlass(
              'bg-[#0369A1]',
              'bg-[#0369A1]/90',
            )}`}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 160 110"
              className="pointer-events-none absolute -right-2 -bottom-2 h-28 w-40 opacity-20"
            >
              <circle cx="110" cy="60" r="40" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="5 5" />
              <circle cx="110" cy="60" r="20" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <polyline points="20,90 65,68 95,74 128,34" fill="none" stroke="#7DD3FC" strokeWidth="2.5" />
              <circle cx="128" cy="34" r="4" fill="#7DD3FC" />
            </svg>
            <div className="relative z-10 flex items-start justify-between gap-2">
              <div>
                <div className="font-display text-base font-semibold">Maps &amp; GPS</div>
                <div className="mt-1 text-xs text-sky-100">
                  Online Google Maps · Offline Car GPS Radar
                </div>
              </div>
              <Navigation className="h-6 w-6 text-sky-100 shrink-0" />
            </div>
            <div className="relative z-10 flex items-center justify-between text-xs text-sky-50">
              <span>Turn-by-turn routes, saved pins &amp; speed HUD</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </div>
          </motion.button>

          {/* 15. Weather Live Tile */}
          <motion.button
            type="button"
            onClick={() => handleLaunch('weather')}
            {...tileMotionProps(14, prefersReducedMotion)}
            className={`metro-tile-surface col-span-2 row-span-1 relative flex flex-col justify-between text-white p-4 text-left cursor-pointer overflow-hidden transition-colors hover:bg-[#1E40AF] ${tileGlass(
              'bg-[#1D4ED8]',
              'bg-[#1D4ED8]/90',
            )}`}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 160 110"
              className="pointer-events-none absolute -right-2 -bottom-2 h-28 w-40 opacity-20"
            >
              <circle cx="116" cy="40" r="18" fill="none" stroke="currentColor" strokeWidth="2" />
              <path
                d="M52 84 H126 C138 84 146 76 146 66 C146 56 138 48 128 48 C124 36 112 28 98 28 C82 28 69 39 67 54 C56 55 48 63 48 72 C48 79 50 84 52 84 Z"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              />
            </svg>
            <div className="relative z-10 flex items-start justify-between gap-2">
              <div>
                <div className="font-display text-base font-semibold">Weather &amp; Road Outlook</div>
                <div className="mt-1 text-xs text-blue-100">
                  Live Forecast · Auto-Cached for Offline Driving
                </div>
              </div>
              <CloudSun className="h-6 w-6 text-amber-200 shrink-0" />
            </div>
            <div className="relative z-10 flex items-center justify-between text-xs text-blue-50">
              <span>Hourly, 7-day &amp; spoken weather briefings</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </div>
          </motion.button>

          {/* 16. Sync & Settings Wide Tile — Orbital HotSync Arcs */}
          <motion.button
            type="button"
            onClick={() => handleLaunch('settings')}
            {...tileMotionProps(15, prefersReducedMotion)}
            className={`metro-tile-surface col-span-2 row-span-1 relative flex flex-col justify-between text-white p-4 text-left cursor-pointer overflow-hidden transition-colors hover:bg-[#1E293B] ${tileGlass(
              'bg-[#334155]',
              'bg-[#334155]/88',
            )}`}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 160 110"
              className="pointer-events-none absolute -right-3 -bottom-4 h-28 w-40 opacity-15"
            >
              <circle cx="112" cy="66" r="42" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="16 8" />
              <circle cx="112" cy="66" r="26" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>

            <div className="relative z-10 flex items-start justify-between">
              <div>
                <div className="font-display text-base font-semibold">
                  Sync, Backup &amp; OS Settings
                </div>
                <div className="mt-1 text-xs text-slate-300 font-mono tabular-nums">
                  Local Storage: {dbSize} · 100% Offline
                </div>
              </div>
              <HardDrive className="h-6 w-6 text-slate-200 shrink-0" />
            </div>
            <div className="relative z-10 flex items-center justify-between text-xs text-slate-200">
              <span>HotSync JSON · Accent Themes · Install App</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </div>
          </motion.button>
        </div>
      ) : (
        /* Classic Windows Phone Alphabetical All Apps Touch List */
        <div
          className={
            isPhoneMode
              ? 'grid grid-cols-1 gap-2'
              : 'grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3'
          }
        >
          {ALL_APPS_LIST.map((app, index) => {
            const Icon = app.icon;
            return (
              <motion.button
                key={app.id}
                type="button"
                onClick={() => handleLaunch(app.id)}
                {...tileMotionProps(index, prefersReducedMotion)}
                className="flex min-h-[68px] items-center gap-4 border border-slate-200/90 dark:border-slate-800/90 bg-white/90 dark:bg-[#111827]/90 backdrop-blur-md p-3 text-left hover:border-blue-500 transition-colors cursor-pointer"
              >
                <div
                  className={`metro-tile-surface flex h-12 w-12 shrink-0 items-center justify-center text-white ${app.accentBg}`}
                >
                  <Icon className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {app.label}
                  </div>
                  <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {app.description}
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      )}
    </div>
  );
};
