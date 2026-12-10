import React from 'react';
import { BookOpen, Calendar as CalendarIcon, Moon, NotebookPen, ShieldAlert, Wind } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { SABBATH_WINDOWS, grantSabbathEmergencyOverride, type SabbathState } from '../lib/sabbath';
import { useTheme } from '../lib/theme';

interface SabbathRestCurtainProps {
  toolName: string;
  sabbathState: SabbathState;
  onOpenBible?: () => void;
  onOpenStillness?: () => void;
  onOpenNotes?: () => void;
  onCloseRoom: () => void;
  onOverrideApplied?: () => void;
}

export const SabbathRestCurtain: React.FC<SabbathRestCurtainProps> = ({
  toolName,
  sabbathState,
  onOpenBible,
  onOpenStillness,
  onOpenNotes,
  onCloseRoom,
  onOverrideApplied,
}) => {
  const { lang } = useI18n();
  const { isDark } = useTheme();
  const copy = (en: string, es: string, fr: string) =>
    lang === 'es' ? es : lang === 'fr' ? fr : en;

  const winLabel = SABBATH_WINDOWS[sabbathState.windowId]?.label[lang] || '9:00 AM–9:00 PM';

  return (
    <div
      data-testid="sabbath-rest-curtain"
      className={`mx-auto my-4 max-w-2xl space-y-4 rounded-3xl border-2 p-5 shadow-sm sm:p-6 ${
        isDark
          ? 'border-[#5a8b76]/50 bg-gradient-to-br from-[#16261f] to-[#111c17] text-[#e6e4d8]'
          : 'border-[#45695a]/40 bg-gradient-to-br from-[#f4f7f2] to-[#fbf7eb] text-[#22352c]'
      }`}
    >
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#45695a] text-white shadow-sm">
          <Moon size={20} />
        </span>
        <div className="space-y-1">
          <p className="text-[11px] font-black uppercase tracking-wider text-[#45695a] dark:text-[#98d4b7]">
            {sabbathState.inScheduledWindow
              ? `${copy('Sunday Sabbath Hours Active', 'Horario Sabático Dominical Activo', 'Repos Dominical Actif')} · ${winLabel}`
              : copy('Sabbath Sanctuary Active', 'Santuario Sabático Activo', 'Sanctuaire du Sabbat Actif')}
          </p>
          <h2 className="font-display text-xl font-bold">
            {copy(
              `${toolName} is resting today`,
              `${toolName} descansa hoy`,
              `${toolName} est au repos aujourd’hui`
            )}
          </h2>
          <p className="text-xs leading-relaxed opacity-85">
            {copy(
              'Because the week is planned Monday through Saturday, heavy academic cramming and drill tools are gently paused. Holy Bible, sacred prayers, Stillness Studio, Notes reflection, and your read-only Monday Calendar remain wide open.',
              'Porque la semana se planifica de lunes a sábado, las herramientas intensivas de estudio quedan en pausa. La Biblia, las oraciones, el Estudio de Quietud, Notas y tu Calendario de lunes (solo lectura) siguen abiertos.',
              'Parce que la semaine est planifiée du lundi au samedi, les exercices intensifs font une pause. La Bible, les prières, le Studio Calme, les Notes et le Calendrier du lundi (lecture seule) restent ouverts.'
            )}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {onOpenBible && (
          <button
            type="button"
            onClick={() => {
              onCloseRoom();
              onOpenBible();
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-4 py-2 text-xs font-bold text-white hover:bg-[#375548]"
          >
            <BookOpen size={14} /> {copy('Open Holy Bible', 'Abrir Biblia', 'Ouvrir la Bible')}
          </button>
        )}
        {onOpenStillness && (
          <button
            type="button"
            onClick={() => {
              onCloseRoom();
              onOpenStillness();
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#45695a]/40 bg-[#45695a]/10 px-4 py-2 text-xs font-bold text-[#36594d] dark:text-[#98d4b7]"
          >
            <Wind size={14} /> {copy('Stillness Studio', 'Estudio de Quietud', 'Studio Calme')}
          </button>
        )}
        {onOpenNotes && (
          <button
            type="button"
            onClick={() => {
              onCloseRoom();
              onOpenNotes();
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-current/20 px-4 py-2 text-xs font-semibold hover:bg-black/5"
          >
            <NotebookPen size={14} /> {copy('Reflect in Notes', 'Reflexionar en Notas', 'Notes')}
          </button>
        )}
        <button
          type="button"
          onClick={onCloseRoom}
          className="inline-flex items-center gap-1.5 rounded-full border border-current/20 px-4 py-2 text-xs font-semibold hover:bg-black/5"
        >
          <CalendarIcon size={14} /> {copy('Back Home', 'Volver al Inicio', 'Accueil')}
        </button>
      </div>

      <div className="border-t border-current/15 pt-3">
        <button
          type="button"
          data-testid="button-sabbath-emergency-override"
          onClick={() => {
            grantSabbathEmergencyOverride();
            onOverrideApplied?.();
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-amber-600/40 bg-amber-500/10 px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-500/20 dark:text-amber-200"
        >
          <ShieldAlert size={14} />
          {copy(
            'Weekend-Shift / Urgent Deadline Override (Unlock Today)',
            'Excepción de Emergencia / Turno de Fin de Semana (Abrir Hoy)',
            'Dérogation d’Urgence / Travail du Week-End (Ouvrir Aujourd’hui)'
          )}
        </button>
      </div>
    </div>
  );
};
