import {
  ArrowLeft,
  BookOpen,
  Calculator,
  Calendar,
  CheckSquare,
  FileText,
  Gamepad2,
  Globe,
  PenTool,
  Smartphone,
  Sparkles,
  Users,
  Wind,
  type LucideIcon,
} from 'lucide-react';
import { useLocation } from 'wouter';

interface SuiteApp {
  id: string;
  label: string;
  desc: string;
  color: string;
  targetRoute: string;
  icon: LucideIcon;
}

const SUITE_APPS: SuiteApp[] = [
  { id: 'datebook', label: 'Date Book', desc: 'Calendar & schedule', color: '#2b6cb0', targetRoute: '/pda?tab=calendar', icon: Calendar },
  { id: 'todo', label: 'To Do', desc: 'Tasks & priorities', color: '#2f855a', targetRoute: '/pda?tab=tasks', icon: CheckSquare },
  { id: 'memopad', label: 'Memo Pad', desc: 'Lined notes & memos', color: '#b7791f', targetRoute: '/pda?tab=notes', icon: FileText },
  { id: 'addressbook', label: 'Contacts', desc: 'Address book', color: '#553c9a', targetRoute: '/pda?tab=contacts', icon: Users },
  { id: 'calc', label: 'Calc & Clock', desc: 'Scientific calc & timer', color: '#2c7a7b', targetRoute: '/pda?room=toolbox', icon: Calculator },
  { id: 'scratchpad', label: 'Scratchpad', desc: 'Quick sketch canvas', color: '#c05621', targetRoute: '/pda?room=sketch', icon: PenTool },
  { id: 'minehunt', label: 'MineHunt', desc: 'Classic puzzle game', color: '#c53030', targetRoute: '/pda', icon: Gamepad2 },
  { id: 'games', label: 'Games Suite', desc: 'Chess, Battleship, Arcade', color: '#7b341e', targetRoute: '/pda', icon: Gamepad2 },
  { id: 'browser', label: 'Browser & Files', desc: 'Tabs & FileViewerPane', color: '#2b6cb0', targetRoute: '/pda?room=files', icon: Globe },
  { id: 'devotional', label: 'Devotional', desc: 'Stories & traditions', color: '#276749', targetRoute: '/library', icon: BookOpen },
  { id: 'stillness', label: 'Stillness', desc: 'Focus & breathing studio', color: '#4a5568', targetRoute: '/pda?room=habits', icon: Wind },
];

export default function PalmPdaSuite() {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-[100dvh] bg-[#141820] text-white">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-white/10 bg-[#141820]/90 px-4 py-3 backdrop-blur-md">
        <button
          type="button"
          onClick={() => setLocation('/')}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/90 transition hover:bg-white/10"
        >
          <ArrowLeft size={14} /> Pocket PDA
        </button>
        <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-emerald-300">
          <Sparkles size={13} />
          <span>PalmPDA Suite</span>
        </div>
        <button
          type="button"
          onClick={() => setLocation('/library')}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/90 transition hover:bg-white/10"
        >
          <BookOpen size={13} /> Library
        </button>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight text-white">PalmPDA Suite</h1>
          <p className="mt-1 text-sm text-white/60">
            PixiPalm classic apps &amp; design integrated inside your PocketPDA shell.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {SUITE_APPS.map((app) => {
            const Icon = app.icon;
            return (
              <button
                key={app.id}
                type="button"
                onClick={() => setLocation(app.targetRoute)}
                className="group flex flex-col items-start gap-3 rounded-2xl border border-white/10 bg-[#1f2530] p-4 text-left transition hover:border-emerald-400/50 hover:bg-[#252d3b]"
              >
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

        <footer className="mt-10 flex flex-wrap items-center justify-center gap-2 border-t border-white/10 pt-6">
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
        </footer>
      </main>
    </div>
  );
}
