import React from 'react';
import { BookOpen, Compass, Home, Sparkles, Sun, X } from 'lucide-react';

interface HouseWelcomeBannerProps {
  isDark: boolean;
  onDismiss: () => void;
  onJumpToday: () => void;
  onOpenLibrary: () => void;
  onOpenBible: () => void;
  onOpenWednesday: () => void;
}

export const HOUSE_WELCOME_KEY = 'pocket-house-welcome-dismissed-v1';

export function isHouseWelcomeDismissed(): boolean {
  try {
    return localStorage.getItem(HOUSE_WELCOME_KEY) === '1';
  } catch {
    return false;
  }
}

export function setHouseWelcomeDismissed(dismissed: boolean): void {
  try {
    if (dismissed) localStorage.setItem(HOUSE_WELCOME_KEY, '1');
    else localStorage.removeItem(HOUSE_WELCOME_KEY);
  } catch {}
}

export const HouseWelcomeBanner: React.FC<HouseWelcomeBannerProps> = ({
  isDark,
  onDismiss,
  onJumpToday,
  onOpenLibrary,
  onOpenBible,
  onOpenWednesday,
}) => {
  const card = isDark
    ? 'border-emerald-400/25 bg-[#18261f] text-[#e6e4d8]'
    : 'border-[#d8d3c0] bg-[#fffdf7] text-[#263e37]';
  const wing = isDark
    ? 'border-white/10 bg-[#13201a]'
    : 'border-[#e6e2d3] bg-[#f7f5ed]';

  return (
    <section
      data-testid="house-welcome-map"
      className={`rounded-2xl border p-4 shadow-sm ${card}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#45695a] text-white">
              <Home size={14} />
            </span>
            <p className="text-[10px] font-bold uppercase tracking-[.14em] opacity-75">
              Smart House · P.A.M. Orientation
            </p>
          </div>
          <h2 className="font-display mt-1.5 text-lg leading-snug">
            Welcome to Pocket PDA — Your Offline Study House &amp; Daily Desk
          </h2>
          <p className="mt-1 text-xs leading-relaxed opacity-85">
            Everything stays private on your device with zero accounts required. All 19 rooms are organized into four wings under one roof, guided throughout by <strong>W.E.D.N.E.S.D.A.Y.</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss House Welcome Map"
          className="shrink-0 rounded-full p-1.5 opacity-70 hover:bg-black/10 hover:opacity-100"
        >
          <X size={15} />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => {
            onJumpToday();
            onDismiss();
          }}
          className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-left transition hover:border-[#45695a] ${wing}`}
        >
          <Compass size={16} className="mt-0.5 shrink-0 text-[#45695a]" />
          <div className="min-w-0">
            <p className="text-xs font-bold">1. Daily Desk</p>
            <p className="mt-0.5 text-[11px] leading-snug opacity-80">
              Today Schedule, Tasks, Calendar, Reminders, Quick Notes, Contacts, 6-Mode Calculator &amp; Weather Radar.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenLibrary();
            onDismiss();
          }}
          className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-left transition hover:border-[#45695a] ${wing}`}
        >
          <BookOpen size={16} className="mt-0.5 shrink-0 text-[#4e6b8a]" />
          <div className="min-w-0">
            <p className="text-xs font-bold">2. Study &amp; Library Wing</p>
            <p className="mt-0.5 text-[11px] leading-snug opacity-80">
              Offline PDF Reader, 6-Subject Learning Hub (K–5 to Seminary), 40k Trilingual Lexicon &amp; Document Forge.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenBible();
            onDismiss();
          }}
          className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-left transition hover:border-[#45695a] ${wing}`}
        >
          <Sun size={16} className="mt-0.5 shrink-0 text-[#8c6d46]" />
          <div className="min-w-0">
            <p className="text-xs font-bold">3. Chapel &amp; Stillness Wing</p>
            <p className="mt-0.5 text-[11px] leading-snug opacity-80">
              66-Book Offline Holy Bible, Direct-to-God 4-Part Liturgy, 5 Daily Solar Prayer Windows, Stillness &amp; Sabbath Rest.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenWednesday();
            onDismiss();
          }}
          className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-left transition hover:border-[#45695a] ${wing}`}
        >
          <Sparkles size={16} className="mt-0.5 shrink-0 text-[#54755e]" />
          <div className="min-w-0">
            <p className="text-xs font-bold">4. Thinking Parlor &amp; W.E.D.N.E.S.D.A.Y.</p>
            <p className="mt-0.5 text-[11px] leading-snug opacity-80">
              Chess, 7-Letter Word Rack, Poetry Parlor, 3-Book Palm Folio Trilogy &amp; your everyday study companion.
            </p>
          </div>
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] opacity-75">
          Reopen anytime via <strong>House Map</strong> in the top bar.
        </span>
        <button
          type="button"
          data-testid="button-enter-house"
          onClick={onDismiss}
          className="rounded-full bg-[#45695a] px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-[#375548]"
        >
          Enter the House
        </button>
      </div>
    </section>
  );
};
