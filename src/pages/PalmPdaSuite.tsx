import { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calculator,
  Calendar,
  CheckSquare,
  Download,
  FileText,
  Gamepad2,
  Globe,
  Keyboard,
  Layers,
  PenTool,
  Smartphone,
  Sparkles,
  Users,
  Wind,
  type LucideIcon,
} from 'lucide-react';
import { useLocation } from 'wouter';
import { CalcClockApp } from '../components/palmpda/CalcClockApp';
import { DevotionalApp } from '../components/palmpda/DevotionalApp';
import { MemoContactsApp } from '../components/palmpda/MemoContactsApp';
import { MineHuntApp } from '../components/palmpda/MineHuntApp';
import { PixiCardDeck } from '../components/palmpda/PixiCardDeck';
import { PixiKeyboardDock } from '../components/palmpda/PixiKeyboardDock';
import { PlannerApp } from '../components/palmpda/PlannerApp';
import { ScratchpadApp } from '../components/palmpda/ScratchpadApp';
import { StillnessApp } from '../components/palmpda/StillnessApp';
import {
  exportPalmCalendarIcs,
  loadPalmData,
  savePalmSketch,
  updateBestTime,
  updatePalmContacts,
  updatePalmDevotional,
  updatePalmEvents,
  updatePalmMemos,
  updatePalmSettings,
  updatePalmTasks,
  type PalmDataV2,
  type PalmDifficulty,
  type PalmSketch,
} from '../lib/palm-data-v2';

type InlineAppId =
  | 'datebook'
  | 'todo'
  | 'memopad'
  | 'addressbook'
  | 'calc'
  | 'scratchpad'
  | 'minehunt'
  | 'devotional'
  | 'stillness';

type ShellTheme = PalmDataV2['settings']['theme'];

interface SuiteApp {
  id: string;
  label: string;
  desc: string;
  color: string;
  icon: LucideIcon;
  inlineApp?: InlineAppId;
  targetRoute?: string;
}

const SUITE_APPS: SuiteApp[] = [
  { id: 'datebook', label: 'Date Book', desc: 'Calendar & schedule', color: '#2b6cb0', inlineApp: 'datebook', icon: Calendar },
  { id: 'todo', label: 'To Do', desc: 'Tasks & priorities', color: '#2f855a', inlineApp: 'todo', icon: CheckSquare },
  { id: 'memopad', label: 'Memo Pad', desc: 'Lined notes & memos', color: '#b7791f', inlineApp: 'memopad', icon: FileText },
  { id: 'addressbook', label: 'Contacts', desc: 'Address book', color: '#553c9a', inlineApp: 'addressbook', icon: Users },
  { id: 'calc', label: 'Calc & Clock', desc: 'Calc, timer & stopwatch', color: '#2c7a7b', inlineApp: 'calc', icon: Calculator },
  { id: 'scratchpad', label: 'Scratchpad', desc: 'Quick sketch canvas', color: '#c05621', inlineApp: 'scratchpad', icon: PenTool },
  { id: 'minehunt', label: 'MineHunt', desc: 'Classic puzzle game', color: '#c53030', inlineApp: 'minehunt', icon: Gamepad2 },
  { id: 'games', label: 'Games Suite', desc: 'Chess, Battleship, Arcade', color: '#7b341e', targetRoute: '/pda', icon: Gamepad2 },
  { id: 'browser', label: 'Browser & Files', desc: 'Tabs & FileViewerPane', color: '#2b6cb0', targetRoute: '/pda?room=files', icon: Globe },
  { id: 'devotional', label: 'Devotional', desc: 'Hours & reflections', color: '#276749', inlineApp: 'devotional', icon: BookOpen },
  { id: 'stillness', label: 'Stillness', desc: 'Focus & breathing studio', color: '#4a5568', inlineApp: 'stillness', icon: Wind },
];

const THEME_BG: Record<ShellTheme, string> = {
  webos: 'bg-[#141820]',
  classic: 'bg-[#1a1d19]',
  slate: 'bg-[#111827]',
};

const THEME_LABELS: Record<ShellTheme, string> = {
  webos: 'webOS',
  classic: 'Classic',
  slate: 'Slate',
};

export default function PalmPdaSuite() {
  const [, setLocation] = useLocation();
  const [palmData, setPalmData] = useState<PalmDataV2>(() => loadPalmData());
  const [activeApp, setActiveApp] = useState<InlineAppId | null>(null);
  const [openAppIds, setOpenAppIds] = useState<InlineAppId[]>([]);
  const [deckOpen, setDeckOpen] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [notice, setNotice] = useState('');

  const theme = palmData.settings.theme;

  const launchApp = (id: InlineAppId) => {
    setOpenAppIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setActiveApp(id);
    setDeckOpen(false);
  };

  const closeCard = (id: string) => {
    const typed = id as InlineAppId;
    setOpenAppIds((prev) => prev.filter((x) => x !== typed));
    if (activeApp === typed) setActiveApp(null);
  };

  const toggleDeck = () => {
    setDeckOpen((prev) => !prev);
  };

  const handleMineHuntWin = (difficulty: PalmDifficulty, seconds: number) => {
    setPalmData(updateBestTime(difficulty, seconds));
  };

  const handleSaveSketch = (sketch: PalmSketch) => {
    setPalmData(savePalmSketch(sketch));
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(palmData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `palm-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice('Exported palm_data_v2 JSON backup.');
  };

  const handleExportIcs = () => {
    const ics = exportPalmCalendarIcs(palmData.events);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'palm-calendar.ics';
    a.click();
    URL.revokeObjectURL(url);
    setNotice(`Exported ${palmData.events.length} calendar event(s) as .ics.`);
  };

  const activeMeta = activeApp ? SUITE_APPS.find((a) => a.inlineApp === activeApp) : null;
  const openCards = openAppIds
    .map((id) => SUITE_APPS.find((a) => a.inlineApp === id))
    .filter((a): a is SuiteApp => Boolean(a));

  return (
    <div className={`flex min-h-[100dvh] flex-col text-white ${THEME_BG[theme] ?? THEME_BG.webos}`}>
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-white/10 bg-black/35 px-3 py-3 backdrop-blur-md">
        <button
          type="button"
          onClick={() => {
            if (deckOpen) {
              setDeckOpen(false);
              setActiveApp(null);
            } else if (activeApp) {
              setActiveApp(null);
            } else {
              setLocation('/');
            }
          }}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/90 transition hover:bg-white/10"
        >
          <ArrowLeft size={14} /> {deckOpen || activeApp ? 'Suite' : 'Pocket PDA'}
        </button>

        <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-emerald-300">
          <Sparkles size={13} />
          <span>{deckOpen ? 'Card Deck' : activeMeta ? activeMeta.label : 'PalmPDA Suite'}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleDeck}
            aria-label="Toggle card deck"
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-xs font-medium transition ${
              deckOpen
                ? 'border-emerald-400/60 bg-emerald-400/20 text-emerald-200'
                : 'border-white/15 bg-white/5 text-white/85 hover:bg-white/10'
            }`}
          >
            <Layers size={13} />
            <span>{openAppIds.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setKeyboardOpen((k) => !k)}
            aria-label="Toggle PixiPalm keyboard"
            className={`inline-flex items-center justify-center rounded-full border p-1.5 transition ${
              keyboardOpen
                ? 'border-emerald-400/60 bg-emerald-400/20 text-emerald-200'
                : 'border-white/15 bg-white/5 text-white/85 hover:bg-white/10'
            }`}
          >
            <Keyboard size={14} />
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
        {deckOpen ? (
          <PixiCardDeck
            cards={openCards}
            activeId={activeApp}
            onSelect={(id) => launchApp(id as InlineAppId)}
            onClose={closeCard}
            onOpenLauncher={() => {
              setDeckOpen(false);
              setActiveApp(null);
            }}
          />
        ) : (
          <>
            {(activeApp === 'datebook' || activeApp === 'todo') && (
              <PlannerApp
                key={activeApp}
                initialView={activeApp === 'todo' ? 'tasks' : 'events'}
                events={palmData.events}
                tasks={palmData.tasks}
                onEventsChange={(events) => setPalmData(updatePalmEvents(events))}
                onTasksChange={(tasks) => setPalmData(updatePalmTasks(tasks))}
                onExportIcs={handleExportIcs}
              />
            )}
            {(activeApp === 'memopad' || activeApp === 'addressbook') && (
              <MemoContactsApp
                key={activeApp}
                initialView={activeApp === 'addressbook' ? 'contacts' : 'memos'}
                memos={palmData.memos}
                contacts={palmData.contacts}
                onMemosChange={(memos) => setPalmData(updatePalmMemos(memos))}
                onContactsChange={(contacts) => setPalmData(updatePalmContacts(contacts))}
              />
            )}
            {activeApp === 'calc' && <CalcClockApp />}
            {activeApp === 'minehunt' && (
              <MineHuntApp bestTimes={palmData.bestTimes} onWin={handleMineHuntWin} />
            )}
            {activeApp === 'devotional' && (
              <DevotionalApp
                devotional={palmData.devotional}
                onChange={(devotional) => setPalmData(updatePalmDevotional(devotional))}
                onOpenLibrary={() => setLocation('/library')}
              />
            )}
            {activeApp === 'stillness' && <StillnessApp />}
            {activeApp === 'scratchpad' && (
              <ScratchpadApp sketches={palmData.sketches} onSaveSketch={handleSaveSketch} />
            )}

            {!activeApp && (
              <>
                <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <h1 className="text-2xl font-bold tracking-tight text-white">PalmPDA Suite</h1>
                    <p className="mt-1 text-sm text-white/60">
                      PixiPalm classic apps &amp; design integrated inside your PocketPDA shell.
                    </p>
                  </div>
                  <div className="flex items-center gap-1 rounded-full border border-white/10 bg-black/25 p-1">
                    {(['webos', 'classic', 'slate'] as ShellTheme[]).map((tKey) => (
                      <button
                        key={tKey}
                        type="button"
                        onClick={() => setPalmData(updatePalmSettings({ theme: tKey }))}
                        className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                          theme === tKey
                            ? 'bg-emerald-400 text-slate-950'
                            : 'text-white/65 hover:text-white'
                        }`}
                      >
                        {THEME_LABELS[tKey]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {SUITE_APPS.map((app) => {
                    const Icon = app.icon;
                    const isOpen = app.inlineApp ? openAppIds.includes(app.inlineApp) : false;
                    return (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => {
                          if (app.inlineApp) {
                            launchApp(app.inlineApp);
                          } else if (app.targetRoute) {
                            setLocation(app.targetRoute);
                          }
                        }}
                        className="group relative flex flex-col items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-4 text-left transition hover:border-emerald-400/50 hover:bg-white/[0.10]"
                      >
                        {isOpen && (
                          <span
                            title="Open in Card Deck"
                            className="absolute right-3 top-3 h-2 w-2 rounded-full bg-emerald-400"
                          />
                        )}
                        <div
                          className="flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-sm"
                          style={{ backgroundColor: app.color }}
                        >
                          <Icon size={22} />
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-white group-hover:text-emerald-200">
                            {app.label}
                          </div>
                          <div className="mt-0.5 text-xs text-white/55">{app.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.06] px-4 py-3">
                  <div className="text-xs text-white/65">
                    <span className="font-mono text-emerald-300">palm_data_v2</span> · {palmData.events.length} event(s) ·{' '}
                    {palmData.tasks.length} task(s) · {palmData.memos.length} memo(s) · {palmData.sketches.length} sketch(es)
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleExportBackup}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white/85 hover:bg-white/10"
                    >
                      <Download size={12} /> Backup JSON
                    </button>
                    <button
                      type="button"
                      onClick={handleExportIcs}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white/85 hover:bg-white/10"
                    >
                      <Calendar size={12} /> Export .ics
                    </button>
                  </div>
                </div>
                {notice && <p className="mt-2 text-center text-xs text-emerald-300">{notice}</p>}

                <div className="mt-8 flex flex-wrap items-center justify-center gap-2 border-t border-white/10 pt-6">
                  <button
                    type="button"
                    onClick={() => setLocation('/library')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-white/85 transition hover:bg-white/10"
                  >
                    <BookOpen size={13} /> Library
                  </button>
                  <button
                    type="button"
                    onClick={() => setLocation('/pda')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-white/85 transition hover:bg-white/10"
                  >
                    <Smartphone size={13} /> Pocket PDA
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </main>

      {keyboardOpen && <PixiKeyboardDock onClose={() => setKeyboardOpen(false)} />}

      <div className="sticky bottom-0 z-20 flex h-9 items-center justify-center border-t border-white/10 bg-black/50 backdrop-blur-md">
        <button
          type="button"
          onClick={toggleDeck}
          aria-label="Gesture pearl — toggle Card Deck"
          className="group flex h-full w-40 items-center justify-center"
        >
          <span
            className={`block transition-transform duration-150 group-hover:scale-x-110 ${
              theme === 'classic' ? 'h-1.5 w-16 rounded-none bg-white/80' : 'h-1 w-20 rounded-full bg-white/75'
            }`}
          />
        </button>
      </div>
    </div>
  );
}
