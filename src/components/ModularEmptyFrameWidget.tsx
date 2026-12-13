import { AlexandriaStudioModal } from './AlexandriaStudioModal';
import { Pixel6DualHudWidgetsV615 } from './Pixel6DualHudWidgetsV614';
// ModularEmptyFrameWidget.tsx
// Customizable & Synced Desk Frame — Leave Blank, Snap Any Mini-Module In, or Pop Out for Pixelbook

import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  FileText,
  Plus,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { useI18n } from '../lib/i18n';
import {
  loadFrameState,
  loadMiniWidgetPopped,
  pushFrameToAndroidWidget,
  saveFrameState,
  saveMiniWidgetPopped,
  type FrameModuleId,
  type FrameState,
} from '../lib/modular-frame';
import { useTheme } from '../lib/theme';

export type { FrameModuleId, FrameState };

const PROVERBS = [
  { ref: 'Proverbs 3:5–6', text: 'Trust in the Lord with all your heart, and do not lean on your own understanding.' },
  { ref: 'Proverbs 16:3', text: 'Commit your work to the Lord, and your plans will be established.' },
  { ref: 'Colossians 3:23', text: 'Whatever you do, work heartily, as for the Lord and not for men.' },
  { ref: 'Micah 6:8', text: 'Do justice, love kindness, and walk humbly with your God.' },
  { ref: 'Philippians 4:8', text: 'Whatever is true, honorable, just, pure, lovely, commendable—think about these things.' },
];

interface ModularEmptyFrameWidgetProps {
  nextTaskTitle?: string;
  onCompleteNextTask?: () => void;
  onOpenTasks: () => void;
  onOpenBible: () => void;
  onOpenPalmFolio: () => void;
  onSaveScratchAsNote: (text: string) => void;
}

export const ModularEmptyFrameWidget: React.FC<ModularEmptyFrameWidgetProps> = ({
  nextTaskTitle,
  onCompleteNextTask,
  onOpenTasks,
  onOpenBible,
  onOpenPalmFolio,
  onSaveScratchAsNote,
}) => {
  const { lang } = useI18n();
  const { isDark } = useTheme();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [showHudPreview, setShowHudPreview] = useState(false);
  const [showAlexandriaStudio, setShowAlexandriaStudio] = useState(false);
  const [state, setState] = useState<FrameState>(loadFrameState);
  const [popped, setPopped] = useState<boolean>(loadMiniWidgetPopped);
  const [syncTick, setSyncTick] = useState(0);

  useEffect(() => {
    const refreshFromSync = () => {
      setState(loadFrameState());
      setSyncTick(t => t + 1);
    };
    const onMiniChanged = () => setPopped(loadMiniWidgetPopped());
    window.addEventListener('pocket-live-sync-applied', refreshFromSync);
    window.addEventListener('pocket-frame-changed', refreshFromSync);
    window.addEventListener('pocket-mini-widget-changed', onMiniChanged);
    return () => {
      window.removeEventListener('pocket-live-sync-applied', refreshFromSync);
      window.removeEventListener('pocket-frame-changed', refreshFromSync);
      window.removeEventListener('pocket-mini-widget-changed', onMiniChanged);
    };
  }, []);

  const updateFrame = (updater: (prev: FrameState) => FrameState) => {
    setState(prev => saveFrameState(updater(prev)));
  };

  const copy = (en: string, es: string, fr: string) =>
    lang === 'es' ? es : lang === 'fr' ? fr : en;

  const folioStats = useMemo(() => {
    try {
      const raw = localStorage.getItem('pocket-palm-folio-trilogy-v1');
      if (!raw) return { solved: 0, symbols: 0 };
      const parsed = JSON.parse(raw) as {
        solvedTrials?: Record<number, boolean>;
        unlockedSymbols?: string[];
      };
      const solved = Object.values(parsed.solvedTrials || {}).filter(Boolean).length;
      const symbols = Array.isArray(parsed.unlockedSymbols) ? parsed.unlockedSymbols.length : 0;
      return { solved, symbols };
    } catch {
      return { solved: 0, symbols: 0 };
    }
  }, [state.module, syncTick]);

  useEffect(() => {
    pushFrameToAndroidWidget(state, {
      nextTaskTitle,
      palmSolved: folioStats.solved,
      palmSymbols: folioStats.symbols,
    });
  }, [state, nextTaskTitle, folioStats.solved, folioStats.symbols]);

  const proverb = useMemo(() => {
    const idx = Math.floor(Date.now() / 86400000) % PROVERBS.length;
    return PROVERBS[idx];
  }, []);

  const daysRemaining = useMemo(() => {
    const target = new Date(`${state.countdownDate}T00:00:00`).getTime();
    const todayStart = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00`).getTime();
    return Math.round((target - todayStart) / 86400000);
  }, [state.countdownDate]);

  const modules: Array<{ id: FrameModuleId; label: string }> = [
    { id: 'steward_hub', label: copy('Hybrid Steward Desk (64-Bit)', 'Escritorio Híbrido (64-Bit)', 'Bureau Hybride (64-Bit)') },
    { id: 'empty', label: copy('Blank Frame (Breathing Space)', 'Marco Vacío', 'Cadre Vide') },
    { id: 'palm_folio', label: copy('The Palm Folio Trilogy', 'Trilogía Folio de Palma', 'Trilogie Folio') },
    { id: 'daily_proverb', label: copy('Daily Wisdom Anchor', 'Proverbio Diario', 'Proverbe du Jour') },
    { id: 'next_task', label: copy('Single Next Focus Task', 'Siguiente Tarea Única', 'Prochaine Tâche') },
    { id: 'countdown', label: copy('Milestone Countdown', 'Cuenta Regresiva', 'Compte à Rebours') },
    { id: 'scratchpad', label: copy('Pocket Scratchpad', 'Bloc Rápido', 'Bloc-Notes Rapide') },
  ];

  const frameBorder = isDark
    ? 'border-white/15 bg-[#1b2923] text-[#e6e4d8]'
    : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]';

  return (
    <div
      data-testid="modular-desk-frame"
      className={`rounded-2xl border p-3.5 transition ${
        state.module === 'empty'
          ? isDark
            ? 'border-dashed border-white/20 bg-white/[0.02] text-[#e6e4d8]'
            : 'border-dashed border-[#c7c0aa] bg-[#fbfaf4]/70 text-[#263e37]'
          : `${frameBorder} shadow-sm`
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] font-black uppercase tracking-widest opacity-60">
          {copy('Modular Desk Frame (Synced)', 'Marco Modular (Sincronizado)', 'Cadre Modulaire (Synchronisé)')}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="button-pop-out-mini-widget"
            onClick={() => {
              const next = !popped;
              setPopped(next);
              saveMiniWidgetPopped(next);
            }}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
              popped
                ? 'border-[#45695a] bg-[#45695a] text-white'
                : 'border-current/20 hover:bg-black/5'
            }`}
            title={copy('Pop out floating corner mini-widget', 'Sacar mini-widget flotante', 'Détacher le mini-widget')}
          >
            <ExternalLink size={11} />
            {popped ? copy('Floating ON', 'Flotante ON', 'Flottant ON') : copy('Pop Out', 'Flotar', 'Détacher')}
          </button>
          {state.module !== 'empty' && (
            <button
              type="button"
              onClick={() => updateFrame(s => ({ ...s, module: 'empty' }))}
              className="rounded-full p-1 opacity-55 hover:bg-black/10 hover:opacity-100"
              title={copy('Clear back to Empty Frame', 'Vaciar marco', 'Vider le cadre')}
            >
              <RotateCcw size={12} />
            </button>
          )}
          <button
            type="button"
            onClick={() => setPickerOpen(v => !v)}
            className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-0.5 text-[11px] font-semibold hover:bg-black/5"
          >
            {pickerOpen ? <X size={11} /> : <Plus size={11} />}
            {pickerOpen
              ? copy('Close', 'Cerrar', 'Fermer')
              : state.module === 'empty'
              ? copy('Snap Widget In', 'Elegir Módulo', 'Choisir Module')
              : copy('Swap', 'Cambiar', 'Changer')}
          </button>
        </div>
      </div>

      {pickerOpen && (
        <div className="mt-2.5 grid grid-cols-2 gap-1.5 border-t border-current/10 pt-2.5 sm:grid-cols-3">
          {modules.map(m => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                updateFrame(s => ({ ...s, module: m.id }));
                setPickerOpen(false);
              }}
              className={`rounded-xl border px-2.5 py-2 text-left text-[11px] font-bold transition ${
                state.module === m.id
                  ? 'border-[#45695a] bg-[#45695a] text-white'
                  : 'border-current/15 hover:bg-black/5'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      )}

      {state.module === 'steward_hub' && !pickerOpen && (
        <div className="mt-2.5 space-y-2 rounded-xl border border-amber-500/45 bg-[#0b101b] p-3 text-zinc-100 shadow-inner">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-xs font-black text-amber-300">✦ W.E.D.N.E.S.D.A.Y. Hybrid Desk</span>
            <span className="rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300">v6.1.6 · 20 Pillars · 25 Games</span>
              <button
                type="button"
                onClick={() => setShowHudPreview(p => !p)}
                className="rounded-full border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/30"
              >
                {showHudPreview ? 'Hide Pixel HUDs' : '📱 Preview 2 Pixel HUDs'}
              </button>
              <button
                type="button"
                onClick={() => setShowAlexandriaStudio(s => !s)}
                className="rounded-full border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/30"
              >
                {showAlexandriaStudio ? 'Hide Studio' : '🏛️ 20 Pillars · E-Ink · CAN'}
              </button>
          </div>
          <p className="text-[11px] text-zinc-300">{nextTaskTitle ? `Next Focus: ${nextTaskTitle}` : `Palm Folio: ${folioStats.solved}/21 Seals · ${folioStats.symbols}/6 Symbols · Offline Vault Ready`}</p>
          <div className="grid grid-cols-4 gap-1.5 text-[10px] font-bold">
            <button type="button" onClick={() => window.dispatchEvent(new CustomEvent('pocket-wednesday-summon', { detail: { prompt: 'Brief me for today' } }))} className="rounded-lg bg-amber-600 py-1.5 text-white">🎙️ Steward</button>
            <button type="button" onClick={onOpenPalmFolio} className="rounded-lg border border-amber-500/40 bg-zinc-900 py-1.5 text-amber-200">✒️ Folio</button>
            <button type="button" onClick={onOpenTasks} className="rounded-lg border border-zinc-700 bg-zinc-900 py-1.5 text-zinc-200">✓ Tasks</button>
            <button type="button" onClick={onOpenBible} className="rounded-lg border border-zinc-700 bg-zinc-900 py-1.5 text-zinc-200">📖 Bible</button>
          </div>
        </div>
      )}

      {state.module === 'empty' && !pickerOpen && (
        <p className="mt-1.5 text-xs opacity-60">
          {copy(
            'Open frame — leave blank for calm space, tap "Snap Widget In", or tap "Pop Out" for a floating corner mini-widget.',
            'Marco libre — déjalo vacío, pulsa «Elegir Módulo» o «Flotar» para un mini-widget en la esquina.',
            'Cadre libre — gardez cet espace calme, choisissez un module ou détachez le mini-widget.'
          )}
        </p>
      )}

      {state.module === 'palm_folio' && (
        <div className="mt-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#b88635]/15 text-[#9c6f27] dark:text-amber-300">
              <Compass size={18} />
            </span>
            <div className="text-xs">
              <div className="font-bold">The Palm Folio Trilogy</div>
              <div className="opacity-75">
                {folioStats.solved}/9 {copy('Trials', 'Pruebas', 'Épreuves')} · {folioStats.symbols}/6{' '}
                {copy('Symbols', 'Símbolos', 'Symboles')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenPalmFolio}
            className="rounded-full bg-[#b88635] px-3.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#9c6f27]"
          >
            {copy('Enter Folio', 'Abrir Folio', 'Ouvrir')}
          </button>
        </div>
      )}

      {state.module === 'daily_proverb' && (
        <div className="mt-2.5 space-y-2">
          <p className="text-xs italic leading-relaxed">“{proverb.text}”</p>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold opacity-70">— {proverb.ref}</span>
            <button
              type="button"
              onClick={onOpenBible}
              className="inline-flex items-center gap-1 rounded-full bg-[#45695a]/15 px-2.5 py-1 text-[11px] font-bold text-[#36594d] dark:text-[#98d4b7]"
            >
              <BookOpen size={12} /> {copy('Read', 'Leer', 'Lire')}
            </button>
          </div>
        </div>
      )}

      {state.module === 'next_task' && (
        <div className="mt-2.5 flex items-center justify-between gap-2">
          {nextTaskTitle ? (
            <>
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Sparkles size={14} className="shrink-0 text-[#45695a]" />
                <span>{nextTaskTitle}</span>
              </div>
              {onCompleteNextTask && (
                <button
                  type="button"
                  onClick={onCompleteNextTask}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-bold text-white"
                >
                  <CheckCircle2 size={12} /> {copy('Done', 'Hecho', 'Fait')}
                </button>
              )}
            </>
          ) : (
            <>
              <span className="text-xs opacity-75">
                {copy('No pending tasks for today.', 'Sin tareas pendientes hoy.', 'Aucune tâche en attente.')}
              </span>
              <button
                type="button"
                onClick={onOpenTasks}
                className="rounded-full border border-current/20 px-3 py-1 text-[11px] font-semibold"
              >
                {copy('Open Tasks', 'Ver Tareas', 'Tâches')}
              </button>
            </>
          )}
        </div>
      )}

      {state.module === 'countdown' && (
        <div className="mt-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock size={16} className="text-[#b88635]" />
              <span className="text-sm font-black">
                {daysRemaining === 0
                  ? copy('Today!', '¡Hoy!', "Aujourd'hui !")
                  : daysRemaining > 0
                  ? `${daysRemaining} ${copy('days left', 'días', 'jours')}`
                  : `${Math.abs(daysRemaining)} ${copy('days ago', 'días atrás', 'j passés')}`}
              </span>
            </div>
            <span className="text-xs font-bold opacity-80">{state.countdownLabel}</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="text"
              value={state.countdownLabel}
              onChange={e => updateFrame(s => ({ ...s, countdownLabel: e.target.value }))}
              className="rounded-lg border border-current/20 bg-transparent px-2 py-1 text-[11px]"
              placeholder="Event name..."
            />
            <input
              type="date"
              value={state.countdownDate}
              onChange={e => updateFrame(s => ({ ...s, countdownDate: e.target.value }))}
              className="rounded-lg border border-current/20 bg-transparent px-2 py-1 text-[11px]"
            />
          </div>
        </div>
      )}

      {state.module === 'scratchpad' && (
        <div className="mt-2.5 space-y-2">
          <textarea
            rows={2}
            value={state.scratchText}
            onChange={e => updateFrame(s => ({ ...s, scratchText: e.target.value }))}
            placeholder={copy('Quick thought, phone number, or idea...', 'Idea rápida o nota...', 'Idée rapide...')}
            className="w-full rounded-xl border border-current/20 bg-transparent p-2 text-xs outline-none focus:ring-1 focus:ring-[#45695a]"
          />
          {state.scratchText.trim() && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  onSaveScratchAsNote(state.scratchText.trim());
                  updateFrame(s => ({ ...s, scratchText: '' }));
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-bold text-white"
              >
                <FileText size={11} /> {copy('Save to Notes', 'Guardar en Notas', 'Enregistrer')}
              </button>
            </div>
          )}
        </div>
      )}
    
      {showAlexandriaStudio && (
        <div className="mt-3">
          <AlexandriaStudioModal onClose={() => setShowAlexandriaStudio(false)} />
        </div>
      )}
      {showHudPreview && (
        <div className="mt-3">
          <Pixel6DualHudWidgetsV615
            nextTaskTitle={nextTaskTitle}
            onTriggerBaritoneVoice={() =>
              window.dispatchEvent(new CustomEvent('pocket-wednesday-summon', { detail: { prompt: 'Brief me for today' } }))
            }
            onOpenDoor={(doorId) => {
              if (doorId === 'BIBLE_CHAPEL') onOpenBible();
              else if (doorId === 'STILLNESS_CHAPEL') window.location.assign('/?action=stillness');
              else if (doorId === 'PARLOR_16BIT_25') window.location.assign('/?action=parlor-arcade');
              else if (doorId === 'AUDI_Q5_DESK') window.location.assign('/?action=car-desk');
              else if (doorId === 'LIBRARY_86') window.location.assign('/library');
              else if (doorId === 'SCAN_FOLIO') window.location.assign('/?action=scan-note');
              else if (doorId === 'QUICK_NOTE') window.location.assign('/?action=quick-note');
              else if (doorId === 'TASKS_CALENDAR') onOpenTasks();
              else window.dispatchEvent(new CustomEvent('pocket-wednesday-summon', { detail: {} }));
            }}
          />
        </div>
      )}
    </div>
  );
};
