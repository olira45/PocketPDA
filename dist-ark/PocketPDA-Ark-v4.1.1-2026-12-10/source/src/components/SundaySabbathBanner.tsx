// SundaySabbathBanner.tsx
// Real Sunday Sabbath Hours (8-8, 9-9, 10-10, Manual) + Sanctuary Mode

import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Calendar as CalendarIcon, CheckCircle2, Circle, Clock, Moon, NotebookPen, ShieldAlert, Sparkles, Sun, Wind, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import {
  SABBATH_WINDOWS,
  SABBATH_WINDOW_ORDER,
  clearSabbathEmergencyOverride,
  evaluateSabbathState,
  grantSabbathEmergencyOverride,
  loadSabbathPrefs,
  saveSabbathPrefs,
  type SabbathState,
  type SabbathWindowId,
} from '../lib/sabbath';
import { useTheme } from '../lib/theme';

interface SundaySabbathBannerProps {
  quietFocus: boolean;
  sabbathState?: SabbathState;
  onToggleQuietFocus: (next: boolean) => void;
  onOpenBible: () => void;
  onOpenStillness: () => void;
  onOpenMondayCalendar?: () => void;
  onOpenNotes?: () => void;
}

const SABBATH_ANCHORS = [
  {
    ref: 'Psalm 23:2–3',
    en: 'He makes me lie down in green pastures. He leads me beside still waters. He restores my soul.',
    es: 'En lugares de delicados pastos me hará descansar; junto a aguas de reposo me pastoreará.',
    fr: 'Il me fait reposer dans de verts pâturages, il me dirige près des eaux paisibles.',
  },
  {
    ref: 'Matthew 11:28',
    en: 'Come to me, all who labor and are heavy laden, and I will give you rest.',
    es: 'Venid a mí todos los que estáis trabajados y cargados, y yo os haré descansar.',
    fr: 'Venez à moi, vous tous qui êtes fatigués et chargés, et je vous donnerai du repos.',
  },
  {
    ref: 'Psalm 46:10',
    en: 'Be still, and know that I am God.',
    es: 'Estad quietos, y conoced que yo soy Dios.',
    fr: 'Arrêtez, et sachez que je suis Dieu.',
  },
  {
    ref: 'Isaiah 30:15',
    en: 'In returning and rest you shall be saved; in quietness and in trust shall be your strength.',
    es: 'En descanso y en reposo seréis salvos; en quietud y en confianza será vuestra fortaleza.',
    fr: 'C’est dans la tranquillité et le repos que sera votre salut, dans le calme et la confiance que sera votre force.',
  },
];

const RHYTHM_KEY_PREFIX = 'pocket-sabbath-rhythm-v1-';

export const SundaySabbathBanner: React.FC<SundaySabbathBannerProps> = ({
  quietFocus,
  sabbathState: propState,
  onToggleQuietFocus,
  onOpenBible,
  onOpenStillness,
  onOpenMondayCalendar,
  onOpenNotes,
}) => {
  const { lang } = useI18n();
  const { isDark } = useTheme();
  const [prefs, setPrefs] = useState(loadSabbathPrefs);
  const sabbath = propState ?? evaluateSabbathState(new Date(), quietFocus, prefs);
  const todayKey = sabbath.todayIso;

  const [dismissedPrompt, setDismissedPrompt] = useState<boolean>(() => {
    try {
      return localStorage.getItem(`pocket-sabbath-dismissed-${todayKey}`) === '1';
    } catch {
      return false;
    }
  });

  const [checked, setChecked] = useState<[boolean, boolean, boolean]>(() => {
    try {
      const raw = localStorage.getItem(`${RHYTHM_KEY_PREFIX}${todayKey}`);
      if (raw) return JSON.parse(raw) as [boolean, boolean, boolean];
    } catch {}
    return [false, false, false];
  });

  useEffect(() => {
    const syncPrefs = () => setPrefs(loadSabbathPrefs());
    window.addEventListener('pocket-sabbath-changed', syncPrefs);
    return () => window.removeEventListener('pocket-sabbath-changed', syncPrefs);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(`${RHYTHM_KEY_PREFIX}${todayKey}`, JSON.stringify(checked));
    } catch {}
  }, [checked, todayKey]);

  const anchor = useMemo(() => {
    const dayNum = Math.floor(Date.now() / 86400000);
    return SABBATH_ANCHORS[dayNum % SABBATH_ANCHORS.length];
  }, []);

  const copy = (en: string, es: string, fr: string) =>
    lang === 'es' ? es : lang === 'fr' ? fr : en;

  const selectWindow = (windowId: SabbathWindowId) => {
    const next = { ...prefs, windowId };
    setPrefs(next);
    saveSabbathPrefs(next);
  };

  const toggleItem = (idx: 0 | 1 | 2) => {
    setChecked(prev => {
      const next = [...prev] as [boolean, boolean, boolean];
      next[idx] = !next[idx];
      return next;
    });
  };

  if (sabbath.overriddenToday && sabbath.isSunday) {
    return (
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 text-xs ${
          isDark
            ? 'border-amber-400/30 bg-[#1e261f] text-[#e6e4d8]'
            : 'border-amber-500/35 bg-amber-50 text-[#3b2d14]'
        }`}
      >
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <ShieldAlert size={14} className="text-amber-600" />
          {copy(
            'Weekend-Shift / Deadline Override active today — heavy study unlocked.',
            'Excepción de fin de semana activa hoy — estudio intensivo desbloqueado.',
            'Dérogation week-end active aujourd’hui — étude intensive déverrouillée.'
          )}
        </span>
        <button
          type="button"
          onClick={() => clearSabbathEmergencyOverride()}
          className="rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#375548]"
        >
          {copy('Resume Sabbath Rest', 'Volver al Reposo', 'Reprendre le Sabbat')}
        </button>
      </div>
    );
  }

  if (!sabbath.sabbathActive) {
    if (!sabbath.isSunday || dismissedPrompt) return null;
    return (
      <div
        data-testid="sunday-sabbath-invite"
        className={`space-y-2 rounded-2xl border px-3.5 py-2.5 shadow-sm ${
          isDark
            ? 'border-amber-400/30 bg-[#1e2923] text-[#e6e4d8]'
            : 'border-[#b88635]/40 bg-[#fbf5e6] text-[#2b2118]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <Sun size={18} className="shrink-0 text-[#b88635]" />
            <div className="text-xs">
              <span className="font-bold">
                {copy('Sunday Sabbath Hours', 'Horario Sabático Dominical', 'Heures de Sabbat du Dimanche')}
              </span>{' '}
              <span className="opacity-80">
                {copy(
                  `Scheduled window: ${SABBATH_WINDOWS[prefs.windowId].label.en}. Enter Sabbath rest early or pick your Sunday hours:`,
                  `Horario elegido: ${SABBATH_WINDOWS[prefs.windowId].label.es}. ¿Entrar en reposo ahora?`,
                  `Plage choisie : ${SABBATH_WINDOWS[prefs.windowId].label.fr}. Entrer en repos ?`
                )}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleQuietFocus(true)}
              className="rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-bold text-white shadow-sm hover:bg-[#375548]"
            >
              {copy('Enter Sabbath Rest', 'Entrar en Reposo', 'Entrer en Repos')}
            </button>
            <button
              type="button"
              onClick={() => {
                try {
                  localStorage.setItem(`pocket-sabbath-dismissed-${todayKey}`, '1');
                } catch {}
                setDismissedPrompt(true);
              }}
              className="rounded-full p-1 opacity-60 hover:bg-black/10 hover:opacity-100"
              aria-label="Dismiss"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
          <Clock size={12} className="opacity-70" />
          {SABBATH_WINDOW_ORDER.map(wId => (
            <button
              key={wId}
              type="button"
              onClick={() => selectWindow(wId)}
              className={`rounded-full px-2.5 py-0.5 font-bold transition ${
                prefs.windowId === wId
                  ? 'bg-[#45695a] text-white'
                  : 'border border-current/20 opacity-80 hover:opacity-100'
              }`}
            >
              {SABBATH_WINDOWS[wId].label[lang]}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const rhythmLabels = [
    copy('Pause cramming — trust your Mon–Sat syllabus plan', 'Pausar estudio intenso — confía en tu plan Lun–Sáb', 'Poser les révisions — fais confiance au plan Lun–Sam'),
    copy('Read one calm chapter in Scripture', 'Leer un capítulo con calma', 'Lire un chapitre dans le calme'),
    copy('5 minutes of stillness & gratitude', '5 minutos de quietud y gratitud', '5 minutes de silence et gratitude'),
  ];

  return (
    <div
      data-testid="sunday-sabbath-sanctuary"
      className={`space-y-3 rounded-2xl border-2 p-4 shadow-sm ${
        isDark
          ? 'border-[#5a8b76]/50 bg-gradient-to-br from-[#16261f] to-[#111c17] text-[#e6e4d8]'
          : 'border-[#45695a]/40 bg-gradient-to-br from-[#f4f7f2] to-[#fbf7eb] text-[#22352c]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#45695a] text-white">
            <Moon size={15} />
          </span>
          <div>
            <p className="text-xs font-black uppercase tracking-wider text-[#45695a] dark:text-[#98d4b7]">
              {sabbath.isSunday
                ? copy('Sunday Sabbath Sanctuary', 'Santuario Sabático', 'Sanctuaire du Dimanche')
                : copy('Sabbath Rest Mode', 'Modo de Reposo Sabático', 'Mode Repos Sabbatique')}
              {' · '}
              {SABBATH_WINDOWS[prefs.windowId].label[lang]}
            </p>
            <p className="text-[11px] opacity-80">
              {copy(
                'Heavy academic drills paused · Bible, Prayers, Stillness, Notes & Monday Calendar open',
                'Estudio intenso en pausa · Biblia, Oraciones, Quietud, Notas y Calendario de Lunes abiertos',
                'Exercices intensifs en pause · Bible, Prières, Calme, Notes et Calendrier du Lundi ouverts'
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => grantSabbathEmergencyOverride()}
            className="rounded-full border border-amber-600/35 bg-amber-500/10 px-2.5 py-1 text-[10px] font-bold text-amber-900 hover:bg-amber-500/20 dark:text-amber-200"
          >
            {copy('Emergency Override', 'Excepción Urgente', 'Dérogation')}
          </button>
          <button
            type="button"
            onClick={() => onToggleQuietFocus(false)}
            className="rounded-full border border-current/25 px-3 py-1 text-[11px] font-semibold hover:bg-black/5"
          >
            {copy('Exit Rest', 'Salir', 'Quitter')}
          </button>
        </div>
      </div>

      {/* Selectable Sunday Rest Hours */}
      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
        <span className="inline-flex items-center gap-1 font-bold opacity-75">
          <Clock size={11} /> {copy('Sunday Hours:', 'Horario:', 'Plage :')}
        </span>
        {SABBATH_WINDOW_ORDER.map(wId => (
          <button
            key={wId}
            type="button"
            data-testid={`sabbath-window-${wId}`}
            onClick={() => selectWindow(wId)}
            className={`rounded-full px-2.5 py-0.5 font-bold transition ${
              prefs.windowId === wId
                ? 'bg-[#45695a] text-white'
                : 'border border-current/20 opacity-75 hover:opacity-100'
            }`}
          >
            {SABBATH_WINDOWS[wId].label[lang]}
          </button>
        ))}
      </div>

      <blockquote className="rounded-xl border border-current/15 bg-white/60 p-3 text-xs italic leading-relaxed dark:bg-black/25">
        “{anchor[lang]}”
        <span className="mt-1 block not-italic font-bold opacity-75">— {anchor.ref}</span>
      </blockquote>

      <div className="space-y-1.5">
        {rhythmLabels.map((label, idx) => {
          const done = checked[idx as 0 | 1 | 2];
          return (
            <button
              key={label}
              type="button"
              onClick={() => toggleItem(idx as 0 | 1 | 2)}
              className={`flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                done
                  ? 'border-[#45695a]/40 bg-[#45695a]/15 line-through opacity-75'
                  : 'border-current/10 bg-white/50 hover:bg-white/80 dark:bg-black/15'
              }`}
            >
              {done ? <CheckCircle2 size={14} className="shrink-0 text-[#45695a]" /> : <Circle size={14} className="shrink-0 opacity-50" />}
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onOpenBible}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#375548]"
        >
          <BookOpen size={13} /> {copy('Open Bible', 'Abrir Biblia', 'Ouvrir la Bible')}
        </button>
        <button
          type="button"
          onClick={onOpenStillness}
          className="inline-flex items-center gap-1.5 rounded-full border border-[#45695a]/40 bg-[#45695a]/10 px-3.5 py-1.5 text-[11px] font-bold text-[#36594d] dark:text-[#98d4b7]"
        >
          <Wind size={13} /> {copy('Stillness Studio', 'Estudio de Quietud', 'Studio Calme')}
        </button>
        {onOpenNotes && (
          <button
            type="button"
            onClick={onOpenNotes}
            className="inline-flex items-center gap-1.5 rounded-full border border-current/20 px-3 py-1.5 text-[11px] font-semibold hover:bg-black/5"
          >
            <NotebookPen size={13} /> {copy('Notes Reflection', 'Notas', 'Notes')}
          </button>
        )}
        {onOpenMondayCalendar && (
          <button
            type="button"
            onClick={onOpenMondayCalendar}
            className="inline-flex items-center gap-1.5 rounded-full border border-current/20 px-3 py-1.5 text-[11px] font-semibold hover:bg-black/5"
          >
            <CalendarIcon size={13} /> {copy('Monday Calendar (Read-Only)', 'Calendario Lunes', 'Lundi (Lecture)')}
          </button>
        )}
        <span className="ml-auto inline-flex items-center gap-1 text-[10px] font-semibold opacity-65">
          <Sparkles size={11} /> {checked.filter(Boolean).length}/3
        </span>
      </div>
    </div>
  );
};
