import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowUp,
  BookMarked,
  BookOpen,
  Calculator,
  Calendar,
  Car,
  ChevronDown,
  ChevronUp,
  CloudSun,
  Columns2,
  Compass,
  Cpu,
  Download,
  FileSpreadsheet,
  FolderOpen,
  Gamepad2,
  GraduationCap,
  Home,
  Layers,
  Lock,
  Mic,
  Monitor,
  Moon,
  Navigation,
  NotebookPen,
  Pencil,
  ScanText,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Tv,
  Users,
  Volume2,
  Wallet,
  Wind,
  Wrench,
  X,
} from 'lucide-react';
import { APP_LANG_LABELS, useI18n, type AppLang, type I18nKey } from '../lib/i18n';
import { EDUCATION_STAGES, type EducationStage } from '../lib/pda-db';
import type { GlobalSearchHit } from '../lib/global-search';
import { getOfflineVaultStatus, type OfflineVaultStatus } from '../lib/offline-packs';
import type { OSModality } from '../lib/tinpet-os';
import { switchTinpetModality } from '../lib/tinpet-runtime';
import type { SabbathState } from '../lib/sabbath';
import type { LiveSyncStatus } from '../lib/live-sync';
import type { ThemeMode } from '../lib/theme';

export type UnifiedRoomId =
  | 'home'
  | 'schedule'
  | 'library'
  | 'bible'
  | 'dictionary'
  | 'audiobooks'
  | 'notes'
  | 'contacts'
  | 'games'
  | 'calculator'
  | 'learning'
  | 'pedagogy'
  | 'alexandria'
  | 'academic'
  | 'office'
  | 'stillness'
  | 'weather'
  | 'wednesday'
  | 'vault'
  | 'ledger'
  | 'habits'
  | 'sketch'
  | 'scanner'
  | 'voice'
  | 'files'
  | 'maps'
  | 'toolbox'
  | 'hardware'
  | 'settings';

export interface WebOsCard {
  readonly id: UnifiedRoomId;
  readonly title: string;
  readonly subtitle: string;
  readonly accent: string;
}

export interface WebOsAppLauncherItem {
  readonly id: UnifiedRoomId;
  readonly label: string;
  readonly sub: string;
  readonly category: 'study' | 'utility' | 'system';
  readonly accent: string;
  readonly Icon: React.ElementType;
}

export interface DoorSubRoomChip {
  readonly chipId: string;
  readonly label: string;
  readonly roomId: UnifiedRoomId;
}

export interface ClearDoorItem {
  readonly id: string;
  readonly roomId: UnifiedRoomId;
  readonly titleKey: I18nKey;
  readonly sub: Record<AppLang, string>;
  readonly accent: string;
  readonly Icon: React.ElementType;
  readonly subRooms: readonly DoorSubRoomChip[];
}

export const SIX_CLEAR_DOORS: readonly ClearDoorItem[] = [
  {
    id: 'read-listen',
    roomId: 'library',
    titleKey: 'doorReadListen',
    sub: {
      en: 'Library, Holy Bible, Dictionary & Audiobooks',
      es: 'Biblioteca, Biblia, Diccionario y Audiolibros',
      fr: 'Bibliothèque, Bible, Dictionnaire & Audio',
    },
    accent: 'bg-[#2a5c4b]',
    Icon: BookOpen,
    subRooms: [
      { chipId: 'library', label: 'Library', roomId: 'library' },
      { chipId: 'bible', label: 'Holy Bible', roomId: 'bible' },
      { chipId: 'dictionary', label: 'Dictionary', roomId: 'dictionary' },
      { chipId: 'audiobooks', label: 'Audiobooks', roomId: 'audiobooks' },
    ],
  },
  {
    id: 'notes-scan',
    roomId: 'notes',
    titleKey: 'doorNotesScan',
    sub: {
      en: 'Notes, Camera & Scan, Draw & Voice',
      es: 'Notas, Cámara y Escaneo, Dibujar y Voz',
      fr: 'Notes, Caméra & Scan, Dessin & Voix',
    },
    accent: 'bg-[#6e5536]',
    Icon: NotebookPen,
    subRooms: [
      { chipId: 'notes-entries', label: 'Notes', roomId: 'notes' },
      { chipId: 'notes-scan', label: 'Camera & Scan', roomId: 'notes' },
      { chipId: 'notes-draw', label: 'Draw', roomId: 'notes' },
      { chipId: 'notes-voice', label: 'Voice', roomId: 'notes' },
      { chipId: 'scanner', label: 'Doc Scanner', roomId: 'scanner' },
      { chipId: 'sketch', label: '4-Paper Ink', roomId: 'sketch' },
    ],
  },
  {
    id: 'study-grow',
    roomId: 'pedagogy',
    titleKey: 'doorStudyGrow',
    sub: {
      en: 'New Hope Studio, Learning, Alexandria & Stillness',
      es: 'Estudio New Hope, Aprendizaje, Alejandría y Quietud',
      fr: 'Studio New Hope, Apprentissage, Alexandrie & Calme',
    },
    accent: 'bg-[#51326b]',
    Icon: GraduationCap,
    subRooms: [
      { chipId: 'pedagogy', label: 'New Hope Studio', roomId: 'pedagogy' },
      { chipId: 'learning', label: 'Learning Centers', roomId: 'learning' },
      { chipId: 'alexandria', label: 'Alexandria 20', roomId: 'alexandria' },
      { chipId: 'academic', label: 'Academic', roomId: 'academic' },
      { chipId: 'office', label: 'Office', roomId: 'office' },
      { chipId: 'stillness', label: 'Stillness', roomId: 'stillness' },
    ],
  },
  {
    id: 'plan-life',
    roomId: 'schedule',
    titleKey: 'doorPlanLife',
    sub: {
      en: 'Calendar, Calculator, Weather, Maps, Vault & Files',
      es: 'Calendario, Calculadora, Clima, Mapas, Bóveda y Archivos',
      fr: 'Calendrier, Calculatrice, Météo, Cartes, Coffre & Fichiers',
    },
    accent: 'bg-[#2a5766]',
    Icon: Calendar,
    subRooms: [
      { chipId: 'schedule', label: 'Calendar & Tasks', roomId: 'schedule' },
      { chipId: 'calculator', label: 'Calculator', roomId: 'calculator' },
      { chipId: 'weather', label: 'Weather', roomId: 'weather' },
      { chipId: 'maps', label: 'GPS Maps', roomId: 'maps' },
      { chipId: 'contacts', label: 'Contacts', roomId: 'contacts' },
      { chipId: 'vault', label: 'AES-256 Vault', roomId: 'vault' },
      { chipId: 'ledger', label: 'Finance', roomId: 'ledger' },
      { chipId: 'habits', label: 'Habits', roomId: 'habits' },
      { chipId: 'files', label: 'Files', roomId: 'files' },
      { chipId: 'toolbox', label: 'Toolbox', roomId: 'toolbox' },
      { chipId: 'hardware', label: 'Silicon Lab', roomId: 'hardware' },
    ],
  },
  {
    id: 'games-play',
    roomId: 'games',
    titleKey: 'doorGamesPlay',
    sub: {
      en: 'Board Games, Chess, Word Rack, Memory & Atari',
      es: 'Juegos de Mesa, Ajedrez, Palabras, Memoria y Atari',
      fr: 'Jeux de Société, Échecs, Mots, Mémoire & Atari',
    },
    accent: 'bg-[#4f3d63]',
    Icon: Gamepad2,
    subRooms: [
      { chipId: 'games-classics', label: 'Board Games', roomId: 'games' },
      { chipId: 'games-chess', label: 'Chess & Battleship', roomId: 'games' },
      { chipId: 'games-words', label: 'Word Rack & Poetry', roomId: 'games' },
      { chipId: 'games-memory', label: 'Memory & Folio', roomId: 'games' },
      { chipId: 'games-arcade', label: '64-Bit Atari', roomId: 'games' },
    ],
  },
  {
    id: 'ask-wednesday',
    roomId: 'wednesday',
    titleKey: 'doorAskWednesday',
    sub: {
      en: 'Companion, Ledger & Controls',
      es: 'Compañero, Registro y Controles',
      fr: 'Compagnon, Registre & Contrôles',
    },
    accent: 'bg-[#2d5948]',
    Icon: Sparkles,
    subRooms: [
      { chipId: 'wednesday-companion', label: 'Companion', roomId: 'wednesday' },
      { chipId: 'wednesday-memory', label: 'Ledger', roomId: 'wednesday' },
      { chipId: 'wednesday-controls', label: 'Controls', roomId: 'wednesday' },
    ],
  },
];

export function findDoorForRoom(roomId: UnifiedRoomId): ClearDoorItem | null {
  if (roomId === 'home') return null;
  if (roomId === 'sketch' || roomId === 'scanner' || roomId === 'voice') {
    return SIX_CLEAR_DOORS.find((d) => d.id === 'notes-scan') ?? null;
  }
  if (roomId === 'habits') {
    return SIX_CLEAR_DOORS.find((d) => d.id === 'plan-life') ?? null;
  }
  return (
    SIX_CLEAR_DOORS.find(
      (d) => d.roomId === roomId || d.subRooms.some((s) => s.roomId === roomId),
    ) ?? null
  );
}

export const WEBOS_APP_CATALOG: readonly WebOsAppLauncherItem[] = [
  // Column 1 / Study & Reading
  { id: 'library', label: 'Library Vault', sub: '40 Offline EPUBs', category: 'study', accent: 'bg-[#2a5c4b]', Icon: BookOpen },
  { id: 'bible', label: 'Holy Bible', sub: '66 Books · KJV', category: 'study', accent: 'bg-[#36594d]', Icon: BookMarked },
  { id: 'dictionary', label: 'Dictionary', sub: 'EN / ES / FR', category: 'study', accent: 'bg-[#284c63]', Icon: Compass },
  { id: 'audiobooks', label: 'Audiobooks', sub: 'Read-Along & Saved Books', category: 'study', accent: 'bg-[#356352]', Icon: Volume2 },
  { id: 'learning', label: 'Learning Hub', sub: '6 Centers + RAG', category: 'study', accent: 'bg-[#3a5575]', Icon: GraduationCap },
  { id: 'pedagogy', label: 'New Hope Studio', sub: 'Timeline · Mirrors · Mentor', category: 'study', accent: 'bg-[#51326b]', Icon: Sparkles },
  { id: 'alexandria', label: 'Alexandria 20', sub: '20 Pillars · CAN', category: 'study', accent: 'bg-[#6b4f2b]', Icon: Layers },
  { id: 'academic', label: 'Academic Studio', sub: 'SM-2 & Syllabus', category: 'study', accent: 'bg-[#2e5f53]', Icon: GraduationCap },
  { id: 'office', label: 'Office Suite', sub: 'Sheets · Slides', category: 'study', accent: 'bg-[#23594a]', Icon: FileSpreadsheet },
  { id: 'stillness', label: 'Stillness', sub: 'Chapel & Focus', category: 'study', accent: 'bg-[#2e5747]', Icon: Wind },

  // Column 2 / Meridian Utility Belt
  { id: 'vault', label: 'AES-256 Vault', sub: 'Encrypted Secrets', category: 'utility', accent: 'bg-[#1e2d3d]', Icon: Lock },
  { id: 'ledger', label: 'Finance Ledger', sub: 'Budget & CSV', category: 'utility', accent: 'bg-[#1f5440]', Icon: Wallet },
  { id: 'habits', label: 'Habit Streaks', sub: 'Daily Rhythm', category: 'utility', accent: 'bg-[#2d5266]', Icon: Activity },
  { id: 'sketch', label: '4-Paper Ink', sub: 'Stylus Sketchpad', category: 'utility', accent: 'bg-[#245955]', Icon: Pencil },
  { id: 'scanner', label: 'Doc Scanner', sub: 'OCR & .docx', category: 'utility', accent: 'bg-[#354470]', Icon: ScanText },
  { id: 'voice', label: 'Voice Memos', sub: 'Local Audio', category: 'utility', accent: 'bg-[#5c3a4d]', Icon: Mic },
  { id: 'files', label: 'File Cabinet', sub: 'IndexedDB Store', category: 'utility', accent: 'bg-[#46515e]', Icon: FolderOpen },
  { id: 'maps', label: 'GPS Maps', sub: 'OSM + Offline', category: 'utility', accent: 'bg-[#194b6b]', Icon: Navigation },
  { id: 'hardware', label: 'Silicon Lab', sub: 'Sensors · NFC · MIDI · OBD', category: 'utility', accent: 'bg-[#1d4e56]', Icon: Cpu },

  // Column 3 / Core Desk & Parlor
  { id: 'schedule', label: 'Schedule', sub: 'Calendar & Tasks', category: 'system', accent: 'bg-[#2a5766]', Icon: Calendar },
  { id: 'notes', label: 'Notes & Ink', sub: 'Journal & Scan', category: 'system', accent: 'bg-[#6e5536]', Icon: NotebookPen },
  { id: 'contacts', label: 'Contacts', sub: 'Address Book', category: 'system', accent: 'bg-[#434c5e]', Icon: Users },
  { id: 'calculator', label: 'Calculator', sub: '6-Mode Offline', category: 'system', accent: 'bg-[#384e57]', Icon: Calculator },
  { id: 'weather', label: 'Weather', sub: '10-Day & Radar', category: 'system', accent: 'bg-[#275163]', Icon: CloudSun },
  { id: 'games', label: 'Game Parlor', sub: 'Atari & Chess', category: 'system', accent: 'bg-[#4f3d63]', Icon: Gamepad2 },
  { id: 'toolbox', label: 'Toolbox', sub: 'Units & Timers', category: 'system', accent: 'bg-[#6b4d22]', Icon: Wrench },
  { id: 'wednesday', label: 'W.E.D.N.E.S.D.A.Y.', sub: 'Offline Companion', category: 'system', accent: 'bg-[#2d5948]', Icon: Sparkles },
];

export interface WebOsShellProps {
  readonly activeRoom: UnifiedRoomId;
  readonly activeDoorChipId?: string;
  readonly openCards: readonly WebOsCard[];
  readonly splitCardId: UnifiedRoomId | null;
  readonly isTabletSplitEligible: boolean;
  readonly themeMode: ThemeMode;
  readonly isDark: boolean;
  readonly lang: AppLang;
  readonly educationStage: EducationStage;
  readonly sabbathState: SabbathState;
  readonly quietFocus: boolean;
  readonly liveSyncStatus: LiveSyncStatus;
  readonly justTypeQuery: string;
  readonly justTypeHits: readonly GlobalSearchHit[];
  readonly onJustTypeChange: (q: string) => void;
  readonly onSelectSearchHit: (hit: GlobalSearchHit) => void;
  readonly onLaunchRoom: (id: UnifiedRoomId) => void;
  readonly onSelectDoorChip?: (chipId: string, roomId: UnifiedRoomId) => void;
  readonly onDismissCard: (id: UnifiedRoomId) => void;
  readonly onToggleSplitCard: (id: UnifiedRoomId | null) => void;
  readonly onNavigateBack: () => void;
  readonly onSummonWednesday: () => void;
  readonly onCycleTheme: () => void;
  readonly onChangeLang: (next: AppLang) => void;
  readonly onChangeEducationStage: (next: EducationStage) => void;
  readonly onToggleSabbath: () => void;
  readonly onToggleQuiet: () => void;
  readonly onOpenSettings: () => void;
  readonly onOpenBackup: () => void;
  readonly onOpenSystemCheck: () => void;
  readonly onOpenFieldManual: () => void;
  readonly splitSecondaryView?: React.ReactNode;
  readonly children: React.ReactNode;
}

export const WebOsShell: React.FC<WebOsShellProps> = ({
  activeRoom,
  activeDoorChipId,
  openCards,
  splitCardId,
  isTabletSplitEligible,
  themeMode,
  isDark,
  lang,
  educationStage,
  sabbathState,
  quietFocus,
  liveSyncStatus,
  justTypeQuery,
  justTypeHits,
  onJustTypeChange,
  onSelectSearchHit,
  onLaunchRoom,
  onSelectDoorChip,
  onDismissCard,
  onToggleSplitCard,
  onNavigateBack,
  onSummonWednesday,
  onCycleTheme,
  onChangeLang,
  onChangeEducationStage,
  onToggleSabbath,
  onToggleQuiet,
  onOpenSettings,
  onOpenBackup,
  onOpenSystemCheck,
  onOpenFieldManual,
  splitSecondaryView,
  children,
}) => {
  const { t } = useI18n();
  const [nowTime, setNowTime] = useState(() =>
    new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  );
  const [sysDropdownOpen, setSysDropdownOpen] = useState(false);
  const [launcherOpen, setLauncherOpen] = useState(false);
  const [showAllRooms, setShowAllRooms] = useState(false);
  const [deckOpen, setDeckOpen] = useState(false);
  const [vaultStatus, setVaultStatus] = useState<OfflineVaultStatus | null>(null);

  const gestureStartRef = useRef<{ x: number; y: number } | null>(null);
  const cardTouchStartYRef = useRef<number | null>(null);
  const longPressTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowTime(new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    void getOfflineVaultStatus().then(setVaultStatus).catch(() => {});
  }, [sysDropdownOpen]);

  const activeCard = openCards.find((c) => c.id === activeRoom);
  const activeRoomLabel =
    activeRoom === 'home'
      ? 'PalmPDA'
      : activeRoom === 'library'
        ? t('pocketLibrary')
        : activeCard?.title || WEBOS_APP_CATALOG.find((a) => a.id === activeRoom)?.label || 'PalmPDA';

  const matchingApps = useMemo(() => {
    const q = justTypeQuery.trim().toLowerCase();
    if (!q) return [];
    return WEBOS_APP_CATALOG.filter(
      (a) => a.label.toLowerCase().includes(q) || a.sub.toLowerCase().includes(q) || a.id.includes(q)
    ).slice(0, 6);
  }, [justTypeQuery]);

  const handleGesturePointerDown = (e: React.PointerEvent) => {
    gestureStartRef.current = { x: e.clientX, y: e.clientY };
    if (longPressTimerRef.current !== null) window.clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      onSummonWednesday();
    }, 520);
  };

  const handleGesturePointerUp = (e: React.PointerEvent) => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    const start = gestureStartRef.current;
    gestureStartRef.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (dy < -28) {
      setLauncherOpen(false);
      setDeckOpen((v) => !v);
    } else if (dx < -40) {
      setDeckOpen(false);
      setLauncherOpen(false);
      onNavigateBack();
    } else if (Math.abs(dx) < 12 && Math.abs(dy) < 12) {
      setLauncherOpen(false);
      setDeckOpen((v) => !v);
    }
  };

  const activeDoor = useMemo(() => findDoorForRoom(activeRoom), [activeRoom]);

  const handleSelectChip = (chip: DoorSubRoomChip) => {
    setLauncherOpen(false);
    setDeckOpen(false);
    if (onSelectDoorChip) {
      onSelectDoorChip(chip.chipId, chip.roomId);
    } else {
      onLaunchRoom(chip.roomId);
    }
  };

  return (
    <div
      data-testid="webos-shell"
      className={`flex h-[100dvh] w-full flex-col overflow-hidden ${
        isDark
          ? 'bg-gradient-to-b from-[#070e18] via-[#0a1620] to-[#081513] text-[#e8eef2]'
          : 'bg-[#f4f2ea] text-[#223831]'
      }`}
    >
      {/* 1. THIN BLACK PALM webOS TOP STATUS BAR */}
      <header
        style={{
          paddingTop: 'env(safe-area-inset-top, 0px)',
          paddingLeft: 'max(env(safe-area-inset-left, 0px), 12px)',
          paddingRight: 'max(env(safe-area-inset-right, 0px), 12px)',
        }}
        className="z-40 flex min-h-10 shrink-0 w-full items-center justify-between border-b border-white/10 bg-[#04070b]/95 text-[11px] font-semibold text-slate-100 backdrop-blur-md"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {activeRoom !== 'home' && (
            <button
              type="button"
              onClick={() => {
                setDeckOpen(false);
                onLaunchRoom('home');
              }}
              aria-label="Return to Home"
              className="inline-flex h-6 items-center gap-1 rounded-full bg-white/10 px-2 text-[10px] font-bold text-emerald-300 hover:bg-white/15"
            >
              <Home size={11} />
              <span className="hidden sm:inline">Home</span>
            </button>
          )}
          <span className="truncate font-bold tracking-wide text-slate-100">{activeRoomLabel}</span>
          {openCards.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setLauncherOpen(false);
                setDeckOpen((v) => !v);
              }}
              className={`hidden items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold sm:inline-flex ${
                deckOpen ? 'bg-emerald-500 text-slate-950' : 'bg-white/10 text-emerald-200 hover:bg-white/15'
              }`}
            >
              <Layers size={10} />
              <span>Cards ({openCards.length})</span>
            </button>
          )}
        </div>

        <div className="shrink-0 font-mono text-[11px] font-bold tracking-wider text-slate-200">
          {nowTime}
        </div>

        <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5">
          <button
            type="button"
            data-testid="webos-system-dropdown-btn"
            onClick={() => setSysDropdownOpen((v) => !v)}
            className="inline-flex h-6 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 text-[10px] font-bold text-emerald-200 hover:bg-white/15"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                liveSyncStatus.linked && liveSyncStatus.state === 'live'
                  ? 'bg-emerald-400'
                  : vaultStatus?.ready
                    ? 'bg-sky-400'
                    : 'bg-amber-400'
              }`}
            />
            <span className="hidden xs:inline">Oil in Lamp</span>
            <ChevronDown size={11} className={sysDropdownOpen ? 'rotate-180 transition' : 'transition'} />
          </button>
        </div>
      </header>

      {/* webOS TOP-RIGHT SYSTEM DROPDOWN MENU */}
      {sysDropdownOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px]"
          onClick={() => setSysDropdownOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="ml-auto mr-2 mt-10 w-[min(92vw,340px)] rounded-2xl border border-emerald-400/25 bg-[#09121c]/95 p-3.5 text-xs text-slate-100 shadow-2xl backdrop-blur-xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">
                  PalmPDA System
                </p>
                <p className="text-sm font-bold">
                  {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSysDropdownOpen(false)}
                className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X size={14} />
              </button>
            </div>

            {/* Oil in Lamp Offline Vault Status */}
            <div className="mt-2.5 rounded-xl border border-emerald-400/20 bg-[#0d1c24] p-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-bold text-emerald-300">
                  <ShieldCheck size={13} /> Oil in Lamp · Offline Vault
                </span>
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200">
                  {vaultStatus?.ready ? 'ARMED' : 'LOCAL'}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-300">
                {vaultStatus?.ready
                  ? `${vaultStatus.bibleBooks} Bible Books · ${vaultStatus.lexiconEntries.toLocaleString()} Lexicon · 40 EPUBs`
                  : '66-Book Bible · 51,925 Lexicon · 40 Offline EPUBs'}
              </p>
            </div>

            {/* Quick Toggles */}
            <div className="mt-2.5 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={onCycleTheme}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-[11px] font-semibold hover:bg-white/10"
              >
                <span>Theme: {themeMode}</span>
                {themeMode === 'auto' ? <Monitor size={12} /> : isDark ? <Sun size={12} /> : <Moon size={12} />}
              </button>
              <button
                type="button"
                onClick={onToggleSabbath}
                className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-[11px] font-semibold ${
                  sabbathState.sabbathActive
                    ? 'border-emerald-400/50 bg-emerald-600/25 text-emerald-200'
                    : 'border-white/10 bg-white/5 hover:bg-white/10'
                }`}
              >
                <span>Sabbath Rest</span>
                <span>{sabbathState.sabbathActive ? 'ON' : 'OFF'}</span>
              </button>
              <button
                type="button"
                onClick={onToggleQuiet}
                className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-[11px] font-semibold ${
                  quietFocus
                    ? 'border-sky-400/50 bg-sky-600/25 text-sky-200'
                    : 'border-white/10 bg-white/5 hover:bg-white/10'
                }`}
              >
                <span>Post-Shift Quiet</span>
                <span>{quietFocus ? 'ON' : 'OFF'}</span>
              </button>
              <label className="relative flex cursor-pointer items-center justify-between rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-[11px] font-semibold hover:bg-white/10">
                <span>{t('languageControlLabel')}: {APP_LANG_LABELS[lang].code}</span>
                <ChevronDown size={11} />
                <select
                  value={lang}
                  onChange={(e) => onChangeLang(e.target.value as AppLang)}
                  className="absolute inset-0 cursor-pointer opacity-0"
                >
                  {(['en', 'es', 'fr'] as AppLang[]).map((c) => (
                    <option key={c} value={c} className="bg-slate-900 text-white">
                      {APP_LANG_LABELS[c].code} · {APP_LANG_LABELS[c].name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5">
              <span className="text-[11px] text-slate-300">{t('gradeAgeControlLabel')}:</span>
              <select
                value={educationStage}
                onChange={(e) => onChangeEducationStage(e.target.value as EducationStage)}
                className="rounded bg-[#0b1520] px-2 py-1 text-[11px] font-bold text-emerald-200 outline-none"
              >
                {EDUCATION_STAGES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Utility Links */}
            <div className="mt-2.5 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setSysDropdownOpen(false);
                  onOpenSettings();
                }}
                className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-[11px] font-semibold hover:bg-white/10"
              >
                <Settings size={12} /> Settings &amp; Sync
              </button>
              <button
                type="button"
                onClick={() => {
                  setSysDropdownOpen(false);
                  onOpenBackup();
                }}
                className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-[11px] font-semibold hover:bg-white/10"
              >
                <Download size={12} /> Backup
              </button>
              <button
                type="button"
                onClick={() => {
                  setSysDropdownOpen(false);
                  onOpenSystemCheck();
                }}
                className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-[11px] font-semibold hover:bg-white/10"
              >
                <Activity size={12} /> System Check
              </button>
              <button
                type="button"
                onClick={() => {
                  setSysDropdownOpen(false);
                  onOpenFieldManual();
                }}
                className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-2 text-[11px] font-semibold hover:bg-white/10"
              >
                <BookOpen size={12} /> Field Manual
              </button>
            </div>

            {/* 4-Face Hardware Switcher */}
            <div className="mt-2.5 border-t border-white/10 pt-2">
              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Switch Hardware Face
              </p>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    ['POCKET_PDA', 'PDA', Smartphone],
                    ['CAR_DESK', 'Audi', Car],
                    ['SHIELD_TV_10FT', 'TV', Tv],
                    ['POCKET_STATION_DOCK', 'Web', Monitor],
                  ] as [OSModality, string, typeof Smartphone][]
                ).map(([mod, lbl, Icon]) => (
                  <button
                    key={mod}
                    type="button"
                    onClick={() => {
                      setSysDropdownOpen(false);
                      void switchTinpetModality(mod);
                    }}
                    className="flex flex-col items-center gap-1 rounded-xl border border-white/10 bg-white/5 py-1.5 text-[10px] font-bold hover:border-emerald-400/50 hover:bg-emerald-500/15"
                  >
                    <Icon size={12} />
                    <span>{lbl}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 1b. "IN THIS DOOR" HORIZONTAL SUB-ROOM BAR (Instant 1-Tap Access to Every App in the Active Door) */}
      {activeDoor && !deckOpen && (
        <nav
          data-testid="in-this-door-bar"
          aria-label="In This Door"
          className={`w-full shrink-0 border-b py-1.5 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] ${
            isDark
              ? 'border-white/10 bg-[#0b151e]/95 text-slate-100'
              : 'border-[#ddd8c8] bg-[#faf8f1] text-[#223831]'
          }`}
        >
          <div className="mx-auto flex w-full max-w-6xl items-center gap-2">
            <span className="shrink-0 whitespace-nowrap text-[10px] font-extrabold uppercase tracking-wider opacity-75">
              In This Door:
            </span>
            <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5 pr-2 scrollbar-none">
              {activeDoor.subRooms.map((chip) => {
                const isChipActive =
                  activeDoorChipId
                    ? activeDoorChipId === chip.chipId
                    : activeRoom === chip.roomId;
                return (
                  <button
                    key={chip.chipId}
                    type="button"
                    data-testid={`door-chip-${chip.chipId}`}
                    onClick={() => handleSelectChip(chip)}
                    className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      isChipActive
                        ? 'bg-[#45695a] text-white shadow-sm'
                        : isDark
                          ? 'border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15'
                          : 'border border-[#d5d0be] bg-white text-[#263e37] hover:bg-[#eef2ee]'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>
        </nav>
      )}

      {/* DEDICATED SCROLLABLE STAGE (Sits Above Footer Dock — Never Covered by Bottom Bar) */}
      <div
        data-testid="webos-scroll-viewport"
        className="min-h-0 flex-1 overflow-y-auto overflow-x-clip pb-8"
      >
      {/* 2. LIVING-ROOM HEADER CONTROLS (1-Tap Language + Grade/Age) & "JUST TYPE" BAR */}
      {activeRoom === 'home' && !deckOpen && (
        <div className="mx-auto mt-2.5 w-full max-w-4xl space-y-2 px-3.5 sm:px-8">
          <div
            data-testid="living-room-header-controls"
            className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-1.5 text-xs shadow-sm ${
              isDark
                ? 'border-white/12 bg-[#0c1a24]/90 text-slate-100'
                : 'border-[#d6d2c1] bg-[#fffdf7]/95 text-[#223831]'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider opacity-70">
                {t('languageControlLabel')}
              </span>
              <div className="inline-flex rounded-full border border-current/15 bg-black/5 p-0.5 dark:bg-white/5">
                {(['en', 'es', 'fr'] as AppLang[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    data-testid={`header-lang-${code}`}
                    onClick={() => onChangeLang(code)}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold transition ${
                      lang === code
                        ? 'bg-[#45695a] text-white shadow-sm'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    {APP_LANG_LABELS[code].code}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex min-w-0 items-center gap-1.5">
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider opacity-70">
                {t('gradeAgeControlLabel')}
              </span>
              <select
                data-testid="header-grade-select"
                value={educationStage}
                onChange={(e) => onChangeEducationStage(e.target.value as EducationStage)}
                className={`max-w-[195px] truncate rounded-full border px-2.5 py-1 text-[11px] font-bold outline-none ${
                  isDark
                    ? 'border-white/15 bg-[#08121a] text-emerald-200'
                    : 'border-[#c8d4cf] bg-white text-[#223831]'
                }`}
              >
                {EDUCATION_STAGES.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.shortLabel} — {st.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div
            className={`relative rounded-2xl border px-3.5 py-2 shadow-sm transition ${
              isDark
                ? 'border-emerald-400/25 bg-[#0c1a24]/90 text-slate-100'
                : 'border-[#c8d4cf] bg-white/90 text-[#1d332c]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Search size={15} className="shrink-0 text-emerald-500" />
              <input
                type="search"
                data-testid="webos-just-type-input"
                value={justTypeQuery}
                onChange={(e) => onJustTypeChange(e.target.value)}
                placeholder="Just Type — search books, Bible, notes, lexicon, or launch any room…"
                className="min-w-0 flex-1 bg-transparent py-1 text-xs font-medium outline-none placeholder:text-current/55"
              />
              {justTypeQuery && (
                <button
                  type="button"
                  onClick={() => onJustTypeChange('')}
                  className="rounded-full p-1 opacity-70 hover:opacity-100"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {justTypeQuery.trim().length >= 1 && (matchingApps.length > 0 || justTypeHits.length > 0) && (
              <div className="mt-2 max-h-72 space-y-2 overflow-y-auto border-t border-current/10 pt-2">
                {matchingApps.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {matchingApps.map((app) => (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => {
                          onJustTypeChange('');
                          onLaunchRoom(app.id);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600/20 px-2.5 py-1 text-[11px] font-bold text-emerald-300 hover:bg-emerald-600/35"
                      >
                        <app.Icon size={12} />
                        <span>{app.label}</span>
                      </button>
                    ))}
                  </div>
                )}
                {justTypeHits.slice(0, 8).map((hit) => (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={() => {
                      onJustTypeChange('');
                      onSelectSearchHit(hit);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-current/10 px-2.5 py-1.5 text-left text-xs hover:bg-emerald-500/10"
                  >
                    <div className="min-w-0">
                      <span className="mr-1.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-400">
                        {hit.badge}
                      </span>
                      <span className="font-semibold">{hit.title}</span>
                      {hit.snippet && <p className="truncate text-[10px] opacity-70">{hit.snippet}</p>}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. SWIPEABLE "DECK OF CARDS" MULTITASKING VIEW */}
      {deckOpen && (
        <section
          data-testid="webos-card-deck"
          className="fixed inset-0 top-9 bottom-20 z-30 flex flex-col justify-between bg-[#050a11]/95 p-4 backdrop-blur-xl"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">
                Palm webOS Card Deck · {openCards.length} Live {openCards.length === 1 ? 'Card' : 'Cards'}
              </p>
              <p className="text-xs text-slate-300">
                Swipe horizontally to browse · Flick up or tap ✕ to dismiss · Tap card to zoom
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDeckOpen(false)}
              className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-bold text-white"
            >
              Done
            </button>
          </div>

          {openCards.length === 0 ? (
            <div className="mx-auto max-w-sm rounded-3xl border border-white/10 bg-[#0b1520] p-8 text-center text-slate-200">
              <Layers size={28} className="mx-auto text-emerald-400" />
              <p className="mt-3 text-base font-bold">No Open Cards Yet</p>
              <p className="mt-1 text-xs text-slate-400">
                Open any room from the Wave Launcher below and it will stay live here as a swipeable card.
              </p>
              <button
                type="button"
                onClick={() => {
                  setDeckOpen(false);
                  setLauncherOpen(true);
                }}
                className="mt-4 rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
              >
                Open App Launcher
              </button>
            </div>
          ) : (
            <div className="flex flex-1 snap-x snap-mandatory items-center gap-4 overflow-x-auto px-4 py-4">
              {openCards.map((card) => {
                const isActive = card.id === activeRoom;
                const isSplit = splitCardId === card.id;
                return (
                  <div
                    key={card.id}
                    onTouchStart={(e) => {
                      cardTouchStartYRef.current = e.touches[0]?.clientY ?? null;
                    }}
                    onTouchEnd={(e) => {
                      const startY = cardTouchStartYRef.current;
                      cardTouchStartYRef.current = null;
                      const endY = e.changedTouches[0]?.clientY;
                      if (startY !== null && typeof endY === 'number' && startY - endY > 55) {
                        onDismissCard(card.id);
                      }
                    }}
                    className={`flex h-[360px] w-[260px] shrink-0 snap-center flex-col justify-between rounded-3xl border p-4 shadow-2xl transition sm:w-[300px] ${
                      isActive
                        ? 'border-emerald-400 bg-gradient-to-b from-[#112433] to-[#0a161c] text-white'
                        : 'border-white/15 bg-gradient-to-b from-[#0d1924] to-[#081016] text-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase text-white ${card.accent}`}>
                          {isActive ? 'Focused' : 'Live'}
                        </span>
                        <h3 className="mt-2 text-lg font-extrabold">{card.title}</h3>
                        <p className="text-xs text-slate-300">{card.subtitle}</p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Dismiss ${card.title}`}
                        title="Flick up / Dismiss card"
                        onClick={() => onDismissCard(card.id)}
                        className="inline-flex items-center gap-0.5 rounded-full bg-white/10 px-2 py-1 text-[10px] font-bold text-rose-300 hover:bg-rose-500/30"
                      >
                        <ArrowUp size={11} />
                        <X size={11} />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setDeckOpen(false);
                        onLaunchRoom(card.id);
                      }}
                      className="my-3 flex flex-1 flex-col items-center justify-center rounded-2xl border border-white/10 bg-black/30 p-4 text-center hover:border-emerald-400/50"
                    >
                      <span className="text-xs font-bold text-emerald-300">Tap to Zoom Full-Screen</span>
                      <span className="mt-1 text-[11px] text-slate-400">Flick up to close card</span>
                    </button>

                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setDeckOpen(false);
                          onLaunchRoom(card.id);
                        }}
                        className="flex-1 rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                      >
                        Focus Card
                      </button>
                      {isTabletSplitEligible && card.id !== activeRoom && (
                        <button
                          type="button"
                          onClick={() => {
                            onToggleSplitCard(isSplit ? null : card.id);
                            setDeckOpen(false);
                          }}
                          className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-bold ${
                            isSplit
                              ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                              : 'border-white/15 bg-white/5 text-slate-200 hover:bg-white/15'
                          }`}
                        >
                          <Columns2 size={13} />
                          <span>{isSplit ? 'Unsplit' : 'Split 2-Up'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div className="h-2" />
        </section>
      )}

      {/* 4. MAIN VIEWPORT (Supports Tablet 2-Card Split View!) */}
      <div>
        {isTabletSplitEligible && splitSecondaryView ? (
          <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 px-4 pt-3 lg:grid-cols-2">
            <div className="min-w-0 rounded-2xl border border-emerald-400/20">{children}</div>
            <div className="min-w-0 rounded-2xl border border-amber-400/25 bg-[#09121a] p-3 text-slate-100">
              <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-2">
                <span className="text-xs font-bold text-amber-300">Tablet Split View · Secondary Card</span>
                <button
                  type="button"
                  onClick={() => onToggleSplitCard(null)}
                  className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-white"
                >
                  Close Split
                </button>
              </div>
              {splitSecondaryView}
            </div>
          </div>
        ) : (
          children
        )}
      </div>
      </div>

      {/* 5. TRANSLUCENT APP LAUNCHER DRAWER ("6 Clear Doors" Simple Mode by Default) */}
      {launcherOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-sm"
          onClick={() => setLauncherOpen(false)}
        >
          <div
            data-testid="webos-app-launcher"
            onClick={(e) => e.stopPropagation()}
            className="mb-20 max-h-[78dvh] w-[min(96vw,700px)] overflow-y-auto rounded-3xl border border-emerald-400/30 bg-[#08121c]/95 p-4 text-slate-100 shadow-2xl backdrop-blur-xl"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">
                  {showAllRooms ? 'All Rooms Directory' : 'One House · 6 Clear Doors'}
                </p>
                <h2 className="text-sm font-extrabold">
                  {showAllRooms ? `All ${WEBOS_APP_CATALOG.length} Rooms` : '6 Clear Doors & Apps'}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setLauncherOpen(false);
                    onOpenSettings();
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-slate-100 hover:bg-white/20"
                >
                  <Settings size={12} /> Settings &amp; Tools
                </button>
                <button
                  type="button"
                  data-testid="toggle-all-rooms"
                  onClick={() => setShowAllRooms((v) => !v)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                    showAllRooms
                      ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                      : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                  }`}
                >
                  {showAllRooms ? '6 Clear Doors' : `All Rooms (${WEBOS_APP_CATALOG.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => setLauncherOpen(false)}
                  className="rounded-full bg-white/10 p-1.5 text-slate-200 hover:bg-white/20"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            {!showAllRooms ? (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {SIX_CLEAR_DOORS.map((door) => {
                  const active = activeDoor?.id === door.id || activeRoom === door.roomId;
                  return (
                    <div
                      key={door.id}
                      data-testid={`clear-door-${door.id}`}
                      className={`flex flex-col rounded-2xl border p-3 text-left transition ${
                        active
                          ? 'border-emerald-400 bg-emerald-500/15'
                          : 'border-white/12 bg-white/5 hover:border-emerald-400/45'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setLauncherOpen(false);
                          setDeckOpen(false);
                          onLaunchRoom(door.roomId);
                        }}
                        className="flex items-center gap-2.5 text-left"
                      >
                        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white shadow ${door.accent}`}>
                          <door.Icon size={18} />
                        </span>
                        <div className="min-w-0">
                          <span className="block text-xs font-extrabold text-slate-100">{t(door.titleKey)}</span>
                          <span className="block truncate text-[10px] text-slate-300">
                            {door.sub[lang]}
                          </span>
                        </div>
                      </button>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {door.subRooms.map((chip) => {
                          const appMeta = WEBOS_APP_CATALOG.find((a) => a.id === chip.roomId);
                          const MiniIcon = appMeta?.Icon ?? door.Icon;
                          return (
                            <button
                              key={chip.chipId}
                              type="button"
                              onClick={() => handleSelectChip(chip)}
                              className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-black/35 px-2 py-1 text-[10px] font-semibold text-emerald-100 hover:border-emerald-400 hover:bg-emerald-500/20"
                            >
                              <MiniIcon size={10} className="shrink-0 text-emerald-300" />
                              <span>{chip.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2.5">
                {WEBOS_APP_CATALOG.map((app) => {
                  const active = activeRoom === app.id;
                  return (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => {
                        setLauncherOpen(false);
                        setDeckOpen(false);
                        onLaunchRoom(app.id);
                      }}
                      className={`flex flex-col items-center rounded-2xl border p-2.5 text-center transition hover:-translate-y-0.5 ${
                        active
                          ? 'border-emerald-400 bg-emerald-500/20'
                          : 'border-white/10 bg-white/5 hover:border-emerald-400/40 hover:bg-white/10'
                      }`}
                    >
                      <span className={`grid h-10 w-10 place-items-center rounded-2xl text-white shadow ${app.accent}`}>
                        <app.Icon size={18} />
                      </span>
                      <span className="mt-1.5 line-clamp-1 text-[11px] font-bold text-slate-100">{app.label}</span>
                      <span className="line-clamp-1 text-[9px] text-slate-400">{app.sub}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. DEDICATED BOTTOM WAVE LAUNCHER FOOTER BAR (Outside Scrolling Viewport — Never Covers Content) */}
      <footer className="relative z-30 flex shrink-0 flex-col items-center border-t border-emerald-400/20 bg-[#071019]/95 px-2 pt-1.5 pb-[max(0.3rem,env(safe-area-inset-bottom))] backdrop-blur-xl">
        {/* Slimmer 5-Icon Wave Dock */}
        <nav
          aria-label="Wave Launcher"
          className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-emerald-400/25 bg-[#071019]/92 px-2 py-1 shadow-[0_10px_30px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:gap-2 sm:px-3"
        >
          <button
            type="button"
            data-testid="wave-dock-schedule"
            onClick={() => {
              setLauncherOpen(false);
              setDeckOpen(false);
              onLaunchRoom('schedule');
            }}
            className={`flex flex-col items-center gap-0.5 rounded-xl px-2 py-0.5 text-[10px] font-bold transition ${
              activeRoom === 'schedule' ? 'bg-emerald-500/25 text-emerald-300' : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            <Calendar size={16} />
            <span className="hidden xs:inline">{t('calendar')}</span>
          </button>

          <button
            type="button"
            data-testid="wave-dock-library"
            onClick={() => {
              setLauncherOpen(false);
              setDeckOpen(false);
              onLaunchRoom('library');
            }}
            className={`flex flex-col items-center gap-0.5 rounded-xl px-2 py-0.5 text-[10px] font-bold transition ${
              activeRoom === 'library' || activeRoom === 'bible'
                ? 'bg-emerald-500/25 text-emerald-300'
                : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            <BookOpen size={16} />
            <span className="hidden xs:inline">{t('library')}</span>
          </button>

          <button
            type="button"
            data-testid="wave-dock-notes"
            onClick={() => {
              setLauncherOpen(false);
              setDeckOpen(false);
              onLaunchRoom('notes');
            }}
            className={`flex flex-col items-center gap-0.5 rounded-xl px-2 py-0.5 text-[10px] font-bold transition ${
              activeRoom === 'notes' ? 'bg-emerald-500/25 text-emerald-300' : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            <NotebookPen size={16} />
            <span className="hidden xs:inline">{t('notes')}</span>
          </button>

          <button
            type="button"
            data-testid="wave-dock-games"
            onClick={() => {
              setLauncherOpen(false);
              setDeckOpen(false);
              onLaunchRoom('games');
            }}
            className={`flex flex-col items-center gap-0.5 rounded-xl px-2 py-0.5 text-[10px] font-bold transition ${
              activeRoom === 'games' ? 'bg-emerald-500/25 text-emerald-300' : 'text-slate-200 hover:bg-white/10'
            }`}
          >
            <Gamepad2 size={16} />
            <span className="hidden xs:inline">{t('doorGamesPlay')}</span>
          </button>

          <button
            type="button"
            data-testid="wave-dock-launcher"
            aria-label="Toggle App Launcher Drawer"
            onClick={() => {
              setDeckOpen(false);
              setLauncherOpen((v) => !v);
            }}
            className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
              launcherOpen
                ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                : 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
            }`}
          >
            <ChevronUp size={18} className={launcherOpen ? 'rotate-180 transition' : 'transition'} />
          </button>
        </nav>

        {/* Glowing Bottom Gesture Bar (Tap/Swipe Up = Card Deck, Swipe Left = Back, Long-Press/Orb = Wednesday) */}
        <div className="pointer-events-auto mt-1 flex items-center gap-3">
          <button
            type="button"
            data-testid="webos-gesture-bar"
            aria-label="webOS Gesture Bar — tap or swipe up for Card Deck, swipe left for Back, hold for Wednesday"
            onPointerDown={handleGesturePointerDown}
            onPointerUp={handleGesturePointerUp}
            className="group flex h-5 w-36 items-center justify-center rounded-full"
          >
            <span className="h-1.5 w-24 rounded-full bg-gradient-to-r from-sky-400 via-emerald-300 to-sky-400 shadow-[0_0_12px_rgba(52,211,153,0.75)] transition group-hover:w-28" />
          </button>
          <button
            type="button"
            aria-label="Summon W.E.D.N.E.S.D.A.Y."
            title="Summon W.E.D.N.E.S.D.A.Y."
            onClick={onSummonWednesday}
            className="grid h-5 w-5 place-items-center rounded-full border border-amber-400/50 bg-amber-500/20 text-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.45)] hover:bg-amber-500/35"
          >
            <Sparkles size={10} />
          </button>
        </div>
      </footer>
    </div>
  );
};
