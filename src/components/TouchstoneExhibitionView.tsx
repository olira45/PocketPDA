import React, { useEffect, useState } from 'react';
import { BookOpen, Compass, LogOut, Maximize2, Sun } from 'lucide-react';
import {
  exitExhibitionDream,
  isAndroidAppRuntime,
  openMainFromExhibition,
  subscribeNativeSensors,
  type NativeSensorFrame,
} from '../lib/platform-bridge';

export interface TouchstoneExhibitionViewProps {
  onExit?: () => void;
}

interface LiturgyOffice {
  office: 'Lauds' | 'Sext' | 'Vespers' | 'Compline';
  hoursLabel: string;
  verse: string;
  ref: string;
}

function getCurrentLiturgyOffice(hour: number): LiturgyOffice {
  if (hour >= 5 && hour < 11) {
    return {
      office: 'Lauds',
      hoursLabel: 'Morning Praise (Lauds)',
      verse: 'My voice shalt thou hear in the morning, O LORD; in the morning will I direct my prayer unto thee, and will look up.',
      ref: 'Psalm 5:3 (KJV)',
    };
  }
  if (hour >= 11 && hour < 17) {
    return {
      office: 'Sext',
      hoursLabel: 'Midday Prayer (Sext)',
      verse: 'Thy word is a lamp unto my feet, and a light unto my path.',
      ref: 'Psalm 119:105 (KJV)',
    };
  }
  if (hour >= 17 && hour < 20) {
    return {
      office: 'Vespers',
      hoursLabel: 'Evening Prayer (Vespers)',
      verse: 'Let my prayer be set forth before thee as incense; and the lifting up of my hands as the evening sacrifice.',
      ref: 'Psalm 141:2 (KJV)',
    };
  }
  return {
    office: 'Compline',
    hoursLabel: 'Night Watch (Compline)',
    verse: 'I will both lay me down in peace, and sleep: for thou, LORD, only makest me dwell in safety.',
    ref: 'Psalm 4:8 (KJV)',
  };
}

interface ExhibitionTaskItem {
  id: string;
  title: string;
  dueDate?: string;
}

function readTopOpenTasks(): ExhibitionTaskItem[] {
  try {
    const raw = localStorage.getItem('pocket-library-pda-v1');
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { tasks?: Array<{ id?: string; title?: string; done?: boolean; completed?: boolean; dueDate?: string }> };
    if (!Array.isArray(parsed.tasks)) return [];
    return parsed.tasks
      .filter((t) => t && !t.done && !t.completed && typeof t.title === 'string' && t.title.trim().length > 0)
      .slice(0, 3)
      .map((t, idx) => ({
        id: t.id || `task-${idx}`,
        title: (t.title || '').trim(),
        dueDate: t.dueDate,
      }));
  } catch {
    return [];
  }
}

export const TouchstoneExhibitionView: React.FC<TouchstoneExhibitionViewProps> = ({ onExit }) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [driftIdx, setDriftIdx] = useState(0);
  const [tasks, setTasks] = useState<ExhibitionTaskItem[]>(() => readTopOpenTasks());
  const [sensorFrame, setSensorFrame] = useState<NativeSensorFrame | null>(null);

  useEffect(() => {
    const clockTimer = window.setInterval(() => {
      setNow(new Date());
      setTasks(readTopOpenTasks());
    }, 15000);
    const driftTimer = window.setInterval(() => {
      setDriftIdx((prev) => (prev + 1) % 4);
    }, 45000);
    return () => {
      window.clearInterval(clockTimer);
      window.clearInterval(driftTimer);
    };
  }, []);

  useEffect(() => {
    if (!isAndroidAppRuntime()) return;
    return subscribeNativeSensors((frame) => {
      setSensorFrame(frame);
    });
  }, []);

  const driftOffsets = [
    'translate3d(0px, 0px, 0)',
    'translate3d(4px, 3px, 0)',
    'translate3d(-3px, 5px, 0)',
    'translate3d(-4px, -3px, 0)',
  ];

  const liturgy = getCurrentLiturgyOffice(now.getHours());
  const timeText = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const dateText = now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

  const handleOpenMain = () => {
    if (openMainFromExhibition()) return;
    if (onExit) {
      onExit();
      return;
    }
    window.location.assign('/');
  };

  const handleExit = () => {
    if (exitExhibitionDream()) return;
    if (onExit) {
      onExit();
      return;
    }
    window.location.assign('/');
  };

  return (
    <div className="fixed inset-0 z-[150] flex flex-col justify-between bg-black p-6 text-slate-100 select-none sm:p-10">
      <div
        className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center space-y-7 transition-transform duration-1000"
        style={{ transform: driftOffsets[driftIdx] }}
      >
        {/* Top Luminous webOS Clock */}
        <div className="space-y-1 text-center">
          <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-emerald-400/80">
            Pocket PDA · Touchstone Exhibition
          </p>
          <p className="text-6xl font-extralight tracking-tight text-white sm:text-7xl">
            {timeText}
          </p>
          <p className="text-sm font-medium text-slate-400">{dateText}</p>
        </div>

        {/* Christian Liturgy of the Hours Card */}
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-amber-300/90">
              <BookOpen size={14} /> {liturgy.hoursLabel}
            </span>
            <span className="text-[11px] text-slate-400">{liturgy.ref}</span>
          </div>
          <p className="text-sm leading-relaxed text-slate-200">&ldquo;{liturgy.verse}&rdquo;</p>
        </div>

        {/* Top 3 Upcoming Agenda / Tasks */}
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-300/80">
            Next On Your Rhythm
          </p>
          {tasks.length === 0 ? (
            <p className="text-xs text-slate-400">Quiet watch — all current tasks are clear.</p>
          ) : (
            <ul className="space-y-1.5 text-xs text-slate-200">
              {tasks.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2">
                  <span className="truncate">• {t.title}</span>
                  {t.dueDate && <span className="shrink-0 text-[10px] text-slate-500">{t.dueDate}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Pixel 6 Barometer / Lux Telemetry Chip (when Android sensors report) */}
        {sensorFrame && (sensorFrame.hasPressure || sensorFrame.hasLight) && (
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-slate-300">
            {sensorFrame.hasPressure && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1">
                <Compass size={13} className="text-sky-400" />
                {sensorFrame.pressureHpa.toFixed(1)} hPa · {sensorFrame.stormForecast || 'Steady'}
              </span>
            )}
            {sensorFrame.hasLight && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1">
                <Sun size={13} className="text-amber-300" />
                {sensorFrame.lux.toFixed(0)} lx
              </span>
            )}
          </div>
        )}
      </div>

      {/* Footer Controls */}
      <div className="mx-auto flex w-full max-w-2xl items-center justify-center gap-3 pt-4">
        <button
          type="button"
          onClick={handleOpenMain}
          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-4 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
        >
          <Maximize2 size={14} /> Open Full Pocket PDA
        </button>
        <button
          type="button"
          onClick={handleExit}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-slate-300 hover:bg-white/10"
        >
          <LogOut size={14} /> Exit Exhibition
        </button>
      </div>
    </div>
  );
};
