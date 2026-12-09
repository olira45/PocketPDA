// SundaySabbathBanner.tsx
// Sunday Sabbath Sanctuary Mode + Quiet Focus Rhythm

import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Circle, Moon, Sparkles, Sun, Wind, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { useTheme } from '../lib/theme';

interface SundaySabbathBannerProps {
  quietFocus: boolean;
  onToggleQuietFocus: (next: boolean) => void;
  onOpenBible: () => void;
  onOpenStillness: () => void;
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
  onToggleQuietFocus,
  onOpenBible,
  onOpenStillness,
}) => {
  const { lang } = useI18n();
  const { isDark } = useTheme();
  const now = new Date();
  const isSunday = now.getDay() === 0;
  const todayKey = now.toISOString().slice(0, 10);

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

  const toggleItem = (idx: 0 | 1 | 2) => {
    setChecked(prev => {
      const next = [...prev] as [boolean, boolean, boolean];
      next[idx] = !next[idx];
      return next;
    });
  };

  // Show gentle Sunday invitation if Quiet/Sabbath Mode is OFF
  if (!quietFocus) {
    if (!isSunday || dismissedPrompt) return null;
    return (
      <div
        className={`flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 shadow-sm ${
          isDark
            ? 'border-amber-400/30 bg-[#1e2923] text-[#e6e4d8]'
            : 'border-[#b88635]/40 bg-[#fbf5e6] text-[#2b2118]'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <Sun size={18} className="shrink-0 text-[#b88635]" />
          <div className="text-xs">
            <span className="font-bold">
              {copy('Sunday Sabbath Mode', 'Modo Sabático Dominical', 'Mode Sabbat du Dimanche')}
            </span>{' '}
            <span className="opacity-80">
              {copy(
                'It’s Sunday — quiet task noise and center on Scripture, stillness, and rest?',
                'Es domingo — ¿silenciamos el ruido de tareas para descansar en la Palabra y la quietud?',
                'C’est dimanche — apaiser l’agitation et se recentrer sur la Parole et le repos ?'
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
    );
  }

  const rhythmLabels = [
    copy('Pause hustle & urgency notifications', 'Pausar la prisa y notificaciones', 'Mettre en pause l’agitation'),
    copy('Read one calm chapter in Scripture', 'Leer un capítulo con calma', 'Lire un chapitre dans le calme'),
    copy('5 minutes of stillness & gratitude', '5 minutos de quietud y gratitud', '5 minutes de silence et gratitude'),
  ];

  return (
    <div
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
              {isSunday
                ? copy('Sunday Sabbath Sanctuary', 'Santuario Sabático', 'Sanctuaire du Dimanche')
                : copy('Quiet Focus · Sabbath Rhythm', 'Enfoque Silencioso · Reposo', 'Mode Calme · Repos')}
            </p>
            <p className="text-[11px] opacity-75">
              {copy('Work laid down · Soul restored', 'Trabajo pausado · Alma renovada', 'Travail posé · Âme apaisée')}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggleQuietFocus(false)}
          className="rounded-full border border-current/25 px-3 py-1 text-[11px] font-semibold hover:bg-black/5"
        >
          {copy('Exit Quiet Mode', 'Salir de Reposo', 'Quitter')}
        </button>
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

      <div className="flex flex-wrap gap-2">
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
        <span className="ml-auto inline-flex items-center gap-1 text-[10px] font-semibold opacity-65">
          <Sparkles size={11} /> {checked.filter(Boolean).length}/3
        </span>
      </div>
    </div>
  );
};