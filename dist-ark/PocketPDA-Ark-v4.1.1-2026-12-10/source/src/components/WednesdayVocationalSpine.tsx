// WednesdayVocationalSpine.tsx
// Grounded Calling, Craft & Faithful Next-Step Compass inside Wednesday

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Compass, Heart, Send, ShieldCheck, Sparkles, Target } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { useTheme } from '../lib/theme';
import type { EducationStage } from '../lib/pda-db';

interface VocationalSpineState {
  giftsAndCraft: string;
  neighborsNeed: string;
  dailyIntegrityHabit: string;
  next48HourStep: string;
  virtues: {
    truthfulness: boolean;
    diligence: boolean;
    humility: boolean;
    courage: boolean;
  };
}

const VOCATION_KEY = 'pocket-wednesday-vocation-v1';

const DEFAULT_SPINE: VocationalSpineState = {
  giftsAndCraft: '',
  neighborsNeed: '',
  dailyIntegrityHabit: '',
  next48HourStep: '',
  virtues: {
    truthfulness: false,
    diligence: false,
    humility: false,
    courage: false,
  },
};

interface WednesdayVocationalSpineProps {
  educationStage: EducationStage;
  onSendToCompanion: (prompt: string) => void;
  onSaveToNotes: (title: string, body: string) => void;
}

export const WednesdayVocationalSpine: React.FC<WednesdayVocationalSpineProps> = ({
  educationStage,
  onSendToCompanion,
  onSaveToNotes,
}) => {
  const { lang } = useI18n();
  const { isDark } = useTheme();
  const [savedToast, setSavedToast] = useState(false);

  const [spine, setSpine] = useState<VocationalSpineState>(() => {
    try {
      const raw = localStorage.getItem(VOCATION_KEY);
      if (raw) return { ...DEFAULT_SPINE, ...JSON.parse(raw) };
    } catch {}
    return DEFAULT_SPINE;
  });

  useEffect(() => {
    try {
      localStorage.setItem(VOCATION_KEY, JSON.stringify(spine));
    } catch {}
  }, [spine]);

  const copy = (en: string, es: string, fr: string) =>
    lang === 'es' ? es : lang === 'fr' ? fr : en;

  const filledCount = [
    spine.giftsAndCraft,
    spine.neighborsNeed,
    spine.dailyIntegrityHabit,
    spine.next48HourStep,
  ].filter(v => v.trim().length > 0).length;

  const virtueList: Array<{ key: keyof VocationalSpineState['virtues']; label: string }> = [
    { key: 'truthfulness', label: copy('Truthfulness (no shortcuts)', 'Veracidad', 'Vérité') },
    { key: 'diligence', label: copy('Diligence in small tasks', 'Diligencia', 'Diligence') },
    { key: 'humility', label: copy('Teachable humility', 'Humildad', 'Humilité') },
    { key: 'courage', label: copy('Courage to serve', 'Valentía', 'Courage') },
  ];

  const handleSaveSnapshot = () => {
    const body = [
      `Stage: ${educationStage}`,
      `1. Gifts & Craft: ${spine.giftsAndCraft || '—'}`,
      `2. Neighbor's Need: ${spine.neighborsNeed || '—'}`,
      `3. Daily Integrity Habit: ${spine.dailyIntegrityHabit || '—'}`,
      `4. Next 48-Hour Step: ${spine.next48HourStep || '—'}`,
      `Virtues Practiced: ${Object.entries(spine.virtues)
        .filter(([, v]) => v)
        .map(([k]) => k)
        .join(', ') || 'none checked yet'}`,
    ].join('\n');
    onSaveToNotes('Vocational Spine Reflection', body);
    setSavedToast(true);
    window.setTimeout(() => setSavedToast(false), 2000);
  };

  const handleAskWednesday = () => {
    const prompt = `Help me sharpen my Vocational Spine (${educationStage}). My gifts/craft: "${
      spine.giftsAndCraft || 'still discerning'
    }". Neighbor's need I care about: "${
      spine.neighborsNeed || 'still discerning'
    }". Daily habit: "${spine.dailyIntegrityHabit || 'building consistency'}". Suggest one wise next 48-hour step.`;
    onSendToCompanion(prompt);
  };

  const cardBg = isDark
    ? 'border-white/15 bg-[#1b2923] text-[#e6e4d8]'
    : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]';
  const inputCls = isDark
    ? 'border-white/15 bg-black/25 text-[#e6e4d8] placeholder:text-white/35'
    : 'border-[#d6d0bd] bg-white text-[#263e37] placeholder:text-black/35';

  return (
    <div className="space-y-3">
      <div className={`rounded-2xl border p-4 ${cardBg}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <Compass size={18} className="text-[#45695a] dark:text-[#8fd0b0]" />
            <div>
              <h3 className="text-sm font-black">
                {copy("Wednesday's Vocational Spine", 'Columna Vocacional', 'Axe Vocationnel')}
              </h3>
              <p className="text-[11px] opacity-75">
                {copy(
                  'Where honest craft meets a real neighbor’s need — Col 3:23',
                  'Donde tu oficio honesto sirve a una necesidad real — Col 3:23',
                  'Là où votre savoir-faire sert un besoin réel — Col 3:23'
                )}
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#45695a]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#36594d] dark:text-[#98d4b7]">
            {filledCount}/4
          </span>
        </div>

        <div className="mt-3 space-y-2.5">
          <label className="block space-y-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold">
              <Sparkles size={12} className="text-[#b88635]" />
              {copy('1. Gifts, Craft & Deep Gladness', '1. Dones y Oficio', '1. Dons & Savoir-Faire')}
            </span>
            <input
              type="text"
              value={spine.giftsAndCraft}
              onChange={e => setSpine(s => ({ ...s, giftsAndCraft: e.target.value }))}
              placeholder={copy('e.g. Teaching clearly, building calm offline tools...', 'Ej. Enseñar, construir...', 'Ex. Enseigner, bâtir...')}
              className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
            />
          </label>

          <label className="block space-y-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold">
              <Heart size={12} className="text-rose-600" />
              {copy("2. Neighbor's Need (Who This Serves)", '2. Necesidad del Prójimo', '2. Besoin du Prochain')}
            </span>
            <input
              type="text"
              value={spine.neighborsNeed}
              onChange={e => setSpine(s => ({ ...s, neighborsNeed: e.target.value }))}
              placeholder={copy('e.g. Students overwhelmed by noisy distraction...', 'Ej. Estudiantes abrumados...', 'Ex. Étudiants surchargés...')}
              className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
            />
          </label>

          <label className="block space-y-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold">
              <ShieldCheck size={12} className="text-[#45695a]" />
              {copy('3. Daily Integrity Discipline', '3. Hábito Diario de Integridad', '3. Discipline Quotidienne')}
            </span>
            <input
              type="text"
              value={spine.dailyIntegrityHabit}
              onChange={e => setSpine(s => ({ ...s, dailyIntegrityHabit: e.target.value }))}
              placeholder={copy('e.g. 45m phone-free deep study + honest citations', 'Ej. 45m de estudio sin móvil', 'Ex. 45 min sans téléphone')}
              className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
            />
          </label>

          <label className="block space-y-1">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold">
              <Target size={12} className="text-[#6d28d9]" />
              {copy('4. Next 48-Hour Faithful Step', '4. Próximo Paso en 48h', '4. Prochain Pas (48h)')}
            </span>
            <input
              type="text"
              value={spine.next48HourStep}
              onChange={e => setSpine(s => ({ ...s, next48HourStep: e.target.value }))}
              placeholder={copy('e.g. Finish outline & check on one teammate', 'Ej. Terminar borrador...', 'Ex. Finir le plan...')}
              className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
            />
          </label>
        </div>

        {/* Virtue Spine Checkboxes */}
        <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {virtueList.map(v => {
            const active = spine.virtues[v.key];
            return (
              <button
                key={v.key}
                type="button"
                onClick={() =>
                  setSpine(s => ({
                    ...s,
                    virtues: { ...s.virtues, [v.key]: !s.virtues[v.key] },
                  }))
                }
                className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-left text-[11px] font-semibold transition ${
                  active
                    ? 'border-[#45695a] bg-[#45695a]/15 text-[#2f5244] dark:text-[#98d4b7]'
                    : 'border-current/15 opacity-75 hover:opacity-100'
                }`}
              >
                <CheckCircle2 size={13} className={"shrink-0 " + (active ? "text-[#45695a]" : "opacity-35")} />
                <span className="leading-snug">{v.label}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleAskWednesday}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#375548]"
          >
            <Send size={12} /> {copy('Counsel with Wednesday', 'Consultar a Wednesday', 'Consulter Wednesday')}
          </button>
          <button
            type="button"
            onClick={handleSaveSnapshot}
            className="inline-flex items-center gap-1.5 rounded-full border border-current/25 px-3.5 py-1.5 text-xs font-semibold hover:bg-black/5"
          >
            {savedToast
              ? copy('✓ Saved to Notes', '✓ Guardado en Notas', '✓ Enregistré')
              : copy('Save Spine to Notes', 'Guardar en Notas', 'Enregistrer')}
          </button>
        </div>
      </div>
    </div>
  );
};