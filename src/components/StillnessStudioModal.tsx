import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  Activity,
  ArrowRight,
  Brain,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  EyeOff,
  Flame,
  Headphones,
  Mic,
  Mountain,
  NotebookPen,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import { SpatialRoomShell } from './SpatialRoomShell';
import { HorizonRoutePicker } from './HorizonRoutePicker';
import { localDateIsoFromDate, type HorizonRouteRequest, type TimeHorizonChoice } from '../lib/schedule-unified';
import { APP_LANG_LABELS, useI18n } from '../lib/i18n';
import {
  BREATH_ANCHOR_PHRASES,
  BREATH_CADENCES,
  EVERYDAY_MOMENTS,
  HINDRANCE_PROFILES,
  PSYCHOLOGY_BRANCHES,
  PSYCHOLOGY_CARDS,
  addParkedThought,
  castHabitIdentityVote,
  deleteHabitRewire,
  getMountainClimbStats,
  loadHabitRewires,
  loadParkedThoughts,
  loadStillnessLog,
  pickLoc,
  recordStillnessSession,
  resolveParkedThought,
  upsertHabitRewire,
  type BreathCadenceId,
  type EverydayMomentId,
  type HabitRewireItem,
  type HindranceId,
  type HindranceProfile,
  type ParkedThought,
  type PsychologyBranchId,
  type PsychologyCard,
  type StillnessSessionLog,
} from '../lib/psychology-core';
import {
  DEFAULT_SOUNDSCAPE,
  StillnessSoundscapeEngine,
  acquireStillnessWakeLockWithMode,
  type WakeLockMode,
  playBreathCueTone,
  playSingingBowl,
  releaseStillnessWakeLock,
  triggerBreathHaptic,
  unlockStillnessAudio,
  type BreathPhase,
  type StillnessSoundscapeConfig,
} from '../lib/stillness-audio';
import { useTheme } from '../lib/theme';
import { recordFeatureSeconds } from '../lib/usage-tracker';
import { hasSpeechRecognition, speakUtterance, startListening, stopListening, stopSpeaking } from '../lib/voice-service';

export type StillnessDoor = 'meditate' | 'reflect';
export type GuidanceTier = 'guided' | 'lightly' | 'unguided';
export type VisualFocusMode = 'ring' | 'candle' | 'horizon' | 'ripple' | 'loosening' | 'pmr' | 'beads';
export type BridgeStyle = 'none' | 'anchor_phrase' | 'sandwich' | 'word_simmer';
export type MindWeather = 'foggy' | 'wired' | 'heavy' | 'steady';

export interface StillnessStudioModalProps {
  initialDoor?: StillnessDoor;
  initialMoment?: EverydayMomentId;
  initialContextTitle?: string;
  onClose: () => void;
  onCreateTask: (title: string, notes?: string) => void;
  onRouteHorizon?: (req: HorizonRouteRequest) => void;
  onSaveJournalNote: (title: string, body: string, tags?: string[]) => void;
}

const LOOSENING_STEPS = [
  { title: '1. Shake Out Wrists & Hands', cue: 'Stand or sit tall. Shake fingers, wrists, and forearms loosely to release static tension.' },
  { title: '2. Slow Neck & Shoulder Circles', cue: 'Roll shoulders backward 6 times on deep inhales; soften your jaw completely.' },
  { title: '3. Spine Stretch & Open Chest', cue: 'Interlace fingers overhead, lengthen your spine, and exhale slowly down.' },
  { title: '4. Settle Into Stillness', cue: 'Rest hands comfortably on thighs or lap. Let breath return to quiet rhythm.' },
];

const PMR_GROUPS = [
  'Hands & Forearms — clench gently for 5s, then let drop slack',
  'Shoulders & Neck — lift toward ears 5s, then drop heavy',
  'Jaw & Brow — press lightly 5s, then smooth & soften',
  'Core & Legs — press feet into floor 5s, then release fully',
];

const SOMATIC_CHIPS = [
  'Released tension',
  'Found clarity',
  'Mind wandered & returned',
  'Felt gratitude',
  'Need physical rest',
];

const WEATHER_OPTIONS: Array<{ id: MindWeather; label: string }> = [
  { id: 'foggy', label: 'Foggy' },
  { id: 'wired', label: 'Wired' },
  { id: 'heavy', label: 'Heavy' },
  { id: 'steady', label: 'Steady' },
];

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function StillnessStudioModal({
  initialDoor = 'meditate',
  initialMoment = 'starting_up',
  initialContextTitle,
  onClose,
  onCreateTask,
  onRouteHorizon,
  onSaveJournalNote,
}: StillnessStudioModalProps) {
  const { isDark } = useTheme();
  const { lang, t } = useI18n();
  const ui = {
    en: {
      door1: 'Door 1 · Meditate',
      door2: 'Door 2 · Reflect & Psych',
      parkBtn: '+ Park a Thought',
      parkShort: 'Park',
      parkPlaceholder: '4-word capture (e.g., email professor Friday)…',
      orRouteNow: 'Or route now:',
      parkedTitle: 'Parked Thoughts Waiting',
      parkedSub: 'Zeigarnik Offload Queue',
      reflectBtn: 'Reflect',
      letGoBtn: 'Let Go',
      expandExplain: 'Expand & Explain: Why Your Brain Does This',
      hideExplain: 'Hide Psychology Explanation',
      twoMinBtn: '2-Min Action ▾',
      brainScience: 'Psychology & Brain Science:',
      twoMinRep: '2-Minute Rep:',
      breathScience: 'Brain Science:',
      mountainClimb: 'Mountain Climb:',
      climbsWord: 'climbs',
      oledWakeActive: 'OLED Eyes-Closed · Screen Wake Lock Active',
      oledAudioKeep: 'OLED Eyes-Closed · WebView Audio Keep-Awake',
      oledManual: 'OLED Eyes-Closed · Manual Screen Timeout',
      oledWarn: 'Android WebView blocked native Wake Lock — silent audio keep-awake is active (adjust screen timeout ≥ 2 min if it dims).',
      tapToWake: 'Tap anywhere to wake screen',
      savedReflection: 'Saved reflection straight to Notes & Journal and logged to your Mountain Climb.',
      optionalBridge: 'Optional Bridge (Meditate + Reflect Together):',
    },
    es: {
      door1: 'Puerta 1 · Meditar',
      door2: 'Puerta 2 · Reflexionar y Psicología',
      parkBtn: '+ Aparcar un pensamiento',
      parkShort: 'Aparcar',
      parkPlaceholder: 'Captura breve (ej. escribir al profesor el viernes)…',
      orRouteNow: 'O enviar ahora:',
      parkedTitle: 'Pensamientos aparcados en espera',
      parkedSub: 'Cola de descarga mental',
      reflectBtn: 'Reflexionar',
      letGoBtn: 'Soltar',
      expandExplain: 'Expandir y explicar: por qué hace esto tu cerebro',
      hideExplain: 'Ocultar explicación psicológica',
      twoMinBtn: 'Acción de 2 min ▾',
      brainScience: 'Psicología y neurociencia:',
      twoMinRep: 'Repetición de 2 minutos:',
      breathScience: 'Ciencia cerebral:',
      mountainClimb: 'Escalada de montaña:',
      climbsWord: 'ascensos',
      oledWakeActive: 'OLED Ojos Cerrados · Pantalla activa',
      oledAudioKeep: 'OLED Ojos Cerrados · Audio activo (WebView)',
      oledManual: 'OLED Ojos Cerrados · Tiempo de pantalla manual',
      oledWarn: 'Android WebView bloqueó Wake Lock nativo — el audio silencioso mantiene activa la sesión (ajusta el tiempo de pantalla ≥ 2 min si se apaga).',
      tapToWake: 'Toca en cualquier parte para despertar la pantalla',
      savedReflection: 'Reflexión guardada en Notas y Diario, y registrada en tu Escalada de Montaña.',
      optionalBridge: 'Puente opcional (Meditar + Reflexionar juntos):',
    },
    fr: {
      door1: 'Porte 1 · Méditer',
      door2: 'Porte 2 · Réfléchir & Psychologie',
      parkBtn: '+ Garer une pensée',
      parkShort: 'Garer',
      parkPlaceholder: 'Capture brève (ex. écrire au prof vendredi)…',
      orRouteNow: 'Ou diriger maintenant :',
      parkedTitle: 'Pensées garées en attente',
      parkedSub: 'File de décharge mentale',
      reflectBtn: 'Réfléchir',
      letGoBtn: 'Lâcher',
      expandExplain: 'Déplier et expliquer : pourquoi le cerveau fait cela',
      hideExplain: 'Masquer l’explication psychologique',
      twoMinBtn: 'Action 2 min ▾',
      brainScience: 'Psychologie & neurosciences :',
      twoMinRep: 'Répétition de 2 minutes :',
      breathScience: 'Science du cerveau :',
      mountainClimb: 'Ascension :',
      climbsWord: 'ascensions',
      oledWakeActive: 'OLED Yeux Fermés · Écran maintenu actif',
      oledAudioKeep: 'OLED Yeux Fermés · Maintien audio (WebView)',
      oledManual: 'OLED Yeux Fermés · Mise en veille manuelle',
      oledWarn: 'Android WebView a bloqué Wake Lock — le maintien audio est actif (réglez la veille ≥ 2 min si l’écran s’éteint).',
      tapToWake: 'Touchez n’importe où pour réveiller l’écran',
      savedReflection: 'Réflexion enregistrée dans Notes & Journal et ajoutée à votre Ascension.',
      optionalBridge: 'Pont optionnel (Méditer + Réfléchir ensemble) :',
    },
  }[lang];

  const [door, setDoor] = useState<StillnessDoor>(initialDoor);
  const [banner, setBanner] = useState(initialContextTitle ? `Context: ${initialContextTitle}` : '');

  const [parkedThoughts, setParkedThoughts] = useState<ParkedThought[]>(loadParkedThoughts);
  const [logs, setLogs] = useState<StillnessSessionLog[]>(loadStillnessLog);
  const [habits, setHabits] = useState<HabitRewireItem[]>(loadHabitRewires);

  const [selectedHindrance, setSelectedHindrance] = useState<HindranceId | null>(null);
  const [cadenceId, setCadenceId] = useState<BreathCadenceId>('phys_sigh');
  const [durationMin, setDurationMin] = useState<number>(5);
  const [guidanceTier, setGuidanceTier] = useState<GuidanceTier>('lightly');
  const [visualMode, setVisualMode] = useState<VisualFocusMode>('ring');
  const [bridgeStyle, setBridgeStyle] = useState<BridgeStyle>('none');
  const [anchorPhraseIdx, setAnchorPhraseIdx] = useState(0);
  const [simmerWord, setSimmerWord] = useState<string>('Stillness');
  const [sandwichQuestion, setSandwichQuestion] = useState<string>('What matters most in the next hour—and what can I release?');
  const [moreModesOpen, setMoreModesOpen] = useState(false);
  const [soundDrawerOpen, setSoundDrawerOpen] = useState(false);

  const [soundCfg, setSoundCfg] = useState<StillnessSoundscapeConfig>(DEFAULT_SOUNDSCAPE);
  const [bellsEnabled, setBellsEnabled] = useState(true);
  const [phaseToneEnabled, setPhaseToneEnabled] = useState(true);
  const [hapticsEnabled, setHapticsEnabled] = useState(true);
  const [eyesClosedOled, setEyesClosedOled] = useState(false);
  const [wakeLockMode, setWakeLockMode] = useState<WakeLockMode>('wakelock');
  const duckTimerRef = useRef<number | null>(null);
  const soundEngineRef = useRef<StillnessSoundscapeEngine | null>(null);

  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [remainingSec, setRemainingSec] = useState(durationMin * 60);
  const [phase, setPhase] = useState<BreathPhase>('inhale');
  const [phaseProgress, setPhaseProgress] = useState(0);
  const [beadsCount, setBeadsCount] = useState(0);
  const [beadsTarget, setBeadsTarget] = useState<10 | 33 | 108>(33);
  const [ripples, setRipples] = useState<Array<{ id: number; x: number; y: number }>>([]);
  const [weatherBefore, setWeatherBefore] = useState<MindWeather | undefined>(undefined);
  const [weatherAfter, setWeatherAfter] = useState<MindWeather | undefined>(undefined);

  const [parkOpen, setParkOpen] = useState(false);
  const [parkInput, setParkInput] = useState('');
  const [parkListening, setParkListening] = useState(false);

  const [activeMoment, setActiveMoment] = useState<EverydayMomentId>(initialMoment);
  const [selectedBranch, setSelectedBranch] = useState<PsychologyBranchId | 'ALL'>('ALL');
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const [toolsDrawerOpen, setToolsDrawerOpen] = useState(false);
  const [showAllBranches, setShowAllBranches] = useState(false);

  const [haltChecks, setHaltChecks] = useState<Record<string, boolean>>({
    hungry: false,
    angry: false,
    lonely: false,
    tired: false,
    water: false,
  });

  const [controlInput, setControlInput] = useState('');
  const [controlBucket, setControlBucket] = useState<'in' | 'out'>('in');
  const [controlItems, setControlItems] = useState<Array<{ id: string; text: string; bucket: 'in' | 'out' }>>([]);

  const [habitMode, setHabitMode] = useState<'build' | 'break'>('build');
  const [habitTitle, setHabitTitle] = useState('');
  const [habitCue, setHabitCue] = useState('');
  const [habitResponse, setHabitResponse] = useState('');
  const [habitIntention, setHabitIntention] = useState('');
  const [habitIdentity, setHabitIdentity] = useState('');

  const [selectedSomatic, setSelectedSomatic] = useState<string[]>([]);
  const [reflectionText, setReflectionText] = useState('');
  const [reflectListening, setReflectListening] = useState(false);

  const activeCadence = useMemo(
    () => BREATH_CADENCES.find(c => c.id === cadenceId) || BREATH_CADENCES[0],
    [cadenceId]
  );
  const activeHindrance = useMemo(
    () => HINDRANCE_PROFILES.find(h => h.id === selectedHindrance) || null,
    [selectedHindrance]
  );
  const activeAnchorPhrase = BREATH_ANCHOR_PHRASES[anchorPhraseIdx % BREATH_ANCHOR_PHRASES.length];
  const mountainStats = useMemo(() => getMountainClimbStats(logs), [logs]);
  const openParked = useMemo(() => parkedThoughts.filter(p => p.status === 'open'), [parkedThoughts]);

  const filteredCards = useMemo(() => {
    return PSYCHOLOGY_CARDS.filter(c => {
      if (selectedBranch !== 'ALL') return c.branch === selectedBranch;
      return c.moment === activeMoment;
    });
  }, [activeMoment, selectedBranch]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        recordFeatureSeconds('stillness', 5);
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!running) {
      setRemainingSec(durationMin * 60);
    }
  }, [durationMin, running]);

  useEffect(() => {
    return () => {
      soundEngineRef.current?.stop();
      stopSpeaking();
      void releaseStillnessWakeLock();
    };
  }, []);

  useEffect(() => {
    const anyAudio =
      soundCfg.rain > 0.01 ||
      soundCfg.waterfall > 0.01 ||
      soundCfg.wind > 0.01 ||
      soundCfg.drone > 0.01 ||
      soundCfg.binauralHz > 0;
    if (!running || paused || !anyAudio) {
      if (!running || paused) soundEngineRef.current?.stop();
      return;
    }
    if (!soundEngineRef.current) {
      soundEngineRef.current = new StillnessSoundscapeEngine();
    }
    soundEngineRef.current.start(soundCfg);
  }, [running, paused, soundCfg]);

  const speakCue = useCallback(
    (text: string) => {
      if (guidanceTier === 'unguided') return;
      const bcp47 = APP_LANG_LABELS[lang]?.bcp47 || 'en-US';
      soundEngineRef.current?.setVoiceDucking(true);
      if (duckTimerRef.current) window.clearTimeout(duckTimerRef.current);
      const restoreMs = Math.max(1800, Math.min(8500, text.length * 75 + 900));
      duckTimerRef.current = window.setTimeout(() => {
        soundEngineRef.current?.setVoiceDucking(false);
        duckTimerRef.current = null;
      }, restoreMs);
      speakUtterance({
        text,
        bcp47,
        rate: 0.88,
        preferMale: true,
        source: 'wednesday',
      });
    },
    [guidanceTier, lang]
  );

  const finishSession = useCallback(
    (completedSec: number) => {
      setRunning(false);
      setPaused(false);
      setEyesClosedOled(false);
      soundEngineRef.current?.fadeOutAndStop(2500);
      void releaseStillnessWakeLock();
      if (bellsEnabled) playSingingBowl('end', Math.max(0.2, soundCfg.masterVolume));

      const isHard = Boolean(
        selectedHindrance ||
          weatherBefore === 'foggy' ||
          weatherBefore === 'wired' ||
          weatherBefore === 'heavy'
      );
      const updated = recordStillnessSession({
        durationSec: Math.max(30, completedSec),
        mode: bridgeStyle !== 'none' ? 'bridge' : 'meditate',
        cadenceId,
        hindrance: selectedHindrance || undefined,
        weatherBefore,
        weatherAfter,
        somaticTags: [],
        wasHardClimb: isHard,
      });
      setLogs(updated);
      setBanner('Session complete. Step into Reflect if you want to triage parked thoughts or log a takeaway.');
    },
    [bellsEnabled, bridgeStyle, cadenceId, selectedHindrance, soundCfg.masterVolume, weatherBefore, weatherAfter]
  );

  useEffect(() => {
    if (!running || paused) return;

    const totalSec = Math.max(30, durationMin * 60);
    let lastSecMark = remainingSec;
    let phaseElapsed = 0;
    let currentPhase: BreathPhase = 'inhale';
    let halfBellFired = false;
    let lastLightCueSec = totalSec;

    const getPhaseDuration = (p: BreathPhase): number => {
      if (p === 'inhale') return activeCadence.inhaleSec;
      if (p === 'inhale2') return activeCadence.inhaleTopOffSec || 0;
      if (p === 'hold') return activeCadence.holdSec;
      if (p === 'exhale') return activeCadence.exhaleSec;
      return activeCadence.restSec;
    };

    const nextNonZeroPhase = (p: BreathPhase): BreathPhase => {
      const order: BreathPhase[] = ['inhale', 'inhale2', 'hold', 'exhale', 'rest'];
      const idx = order.indexOf(p);
      for (let step = 1; step <= order.length; step++) {
        const candidate = order[(idx + step) % order.length];
        if (getPhaseDuration(candidate) > 0.05) return candidate;
      }
      return 'inhale';
    };

    const onPhaseEnter = (p: BreathPhase) => {
      setPhase(p);
      if (phaseToneEnabled) playBreathCueTone(p, soundCfg.masterVolume * 0.6);
      if (hapticsEnabled) triggerBreathHaptic(p);
      if (guidanceTier === 'guided') {
        if (p === 'inhale') speakCue('Breathe in slowly');
        else if (p === 'inhale2') speakCue('Top off inhale');
        else if (p === 'hold') speakCue('Hold gently');
        else if (p === 'exhale') speakCue('Breathe out long and slow');
      }
    };

    onPhaseEnter('inhale');

    const tickMs = 100;
    const timer = window.setInterval(() => {
      phaseElapsed += tickMs / 1000;
      const pDur = Math.max(0.4, getPhaseDuration(currentPhase));
      if (phaseElapsed >= pDur) {
        phaseElapsed = 0;
        currentPhase = nextNonZeroPhase(currentPhase);
        onPhaseEnter(currentPhase);
      }
      setPhaseProgress(Math.min(1, phaseElapsed / Math.max(0.4, getPhaseDuration(currentPhase))));

      setRemainingSec(prev => {
        const next = prev - tickMs / 1000;
        const wholeNext = Math.ceil(next);
        if (wholeNext !== lastSecMark) {
          lastSecMark = wholeNext;
          if (!halfBellFired && wholeNext <= Math.floor(totalSec / 2) && totalSec >= 120) {
            halfBellFired = true;
            if (bellsEnabled) playSingingBowl('mid', Math.max(0.2, soundCfg.masterVolume));
          }
          if (guidanceTier === 'lightly' && lastLightCueSec - wholeNext >= 90 && wholeNext > 15) {
            lastLightCueSec = wholeNext;
            speakCue('Notice your shoulders soften. Return gently to this breath.');
          }
        }
        if (next <= 0) {
          window.clearInterval(timer);
          finishSession(totalSec);
          return 0;
        }
        return next;
      });
    }, tickMs);

    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, paused, activeCadence, durationMin, guidanceTier, bellsEnabled, phaseToneEnabled, hapticsEnabled]);

  function startMeditation() {
    unlockStillnessAudio();
    if (bellsEnabled) playSingingBowl('start', Math.max(0.25, soundCfg.masterVolume));
    void acquireStillnessWakeLockWithMode().then(setWakeLockMode);
    setRemainingSec(durationMin * 60);
    setPaused(false);
    setRunning(true);
    setBanner('');
  }

  function stopMeditationEarly() {
    const elapsed = Math.max(15, durationMin * 60 - Math.floor(remainingSec));
    setRunning(false);
    setPaused(false);
    setEyesClosedOled(false);
    if (duckTimerRef.current) { window.clearTimeout(duckTimerRef.current); duckTimerRef.current = null; }
    soundEngineRef.current?.fadeOutAndStop(450);
    stopSpeaking();
    void releaseStillnessWakeLock();
    if (elapsed >= 30) {
      finishSession(elapsed);
    } else {
      setRemainingSec(durationMin * 60);
    }
  }

  function selectHindrance(h: HindranceProfile) {
    setSelectedHindrance(prev => (prev === h.id ? null : h.id));
    setCadenceId(h.recommendedCadence);
    setBanner(`${pickLoc(h.title, lang)} → set to ${pickLoc(BREATH_CADENCES.find(c => c.id === h.recommendedCadence)!.title, lang)}`);
  }

  const [routingCardId, setRoutingCardId] = useState<string | null>(null);
  const todayIso = localDateIsoFromDate(new Date());

  function dispatchHorizon(title: string, notes: string, horizon: TimeHorizonChoice, dateIso?: string) {
    const clean = title.trim();
    if (!clean) return;
    if (onRouteHorizon) {
      onRouteHorizon({ horizon, title: clean, notes, dateIso });
    } else {
      onCreateTask(clean, notes);
    }
    const label =
      horizon === 'today-task'
        ? 'Today (Tasks)'
        : horizon === 'tomorrow-reminder'
          ? 'Tomorrow (Reminders)'
          : `Calendar (${dateIso || 'picked date'})`;
    setBanner(`Routed "${clean}" → ${label}.`);
  }

  function handleParkThoughtSubmit() {
    const created = addParkedThought(parkInput, 'stillness');
    if (!created) return;
    setParkedThoughts(loadParkedThoughts());
    setParkInput('');
    setParkOpen(false);
    setBanner(`Parked "${created.text}" — waiting cleanly in Reflect after your bell.`);
  }

  async function toggleMicForPark() {
    if (!hasSpeechRecognition()) return;
    if (parkListening) {
      stopListening();
      setParkListening(false);
      return;
    }
    setParkListening(true);
    const res = await startListening(lang);
    setParkListening(false);
    const tr = res.transcript?.trim();
    if (res.ok && tr) {
      setParkInput(tr);
    }
  }

  async function toggleMicForReflect() {
    if (!hasSpeechRecognition()) return;
    if (reflectListening) {
      stopListening();
      setReflectListening(false);
      return;
    }
    setReflectListening(true);
    const res = await startListening(lang);
    setReflectListening(false);
    const tr = res.transcript?.trim();
    if (res.ok && tr) {
      setReflectionText(prev => (prev ? `${prev} ${tr}` : tr));
    }
  }

  function handleRippleTap(e: ReactPointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    const id = Date.now() + Math.random();
    setRipples(prev => [...prev.slice(-6), { id, x, y }]);
    window.setTimeout(() => {
      setRipples(prev => prev.filter(r => r.id !== id));
    }, 1600);
  }

  function handleSaveReflectionToJournal() {
    const parts: string[] = [];
    if (weatherBefore || weatherAfter) {
      parts.push(`Mind Weather: ${weatherBefore || '—'} → ${weatherAfter || '—'}`);
    }
    if (selectedHindrance && activeHindrance) {
      parts.push(`Hindrance: ${pickLoc(activeHindrance.title, lang)}`);
    }
    if (selectedSomatic.length) {
      parts.push(`Noticed: ${selectedSomatic.join(' · ')}`);
    }
    if (reflectionText.trim()) {
      parts.push('', reflectionText.trim());
    }
    if (controlItems.length > 0) {
      const inCtrl = controlItems.filter(i => i.bucket === 'in').map(i => `  - ${i.text}`);
      const outCtrl = controlItems.filter(i => i.bucket === 'out').map(i => `  - ${i.text}`);
      parts.push('', 'Control Sorter:');
      if (inCtrl.length) parts.push('In My Control:', ...inCtrl);
      if (outCtrl.length) parts.push('Outside My Control (Release):', ...outCtrl);
    }
    if (!parts.length) {
      setBanner('Pick a check-in chip or write a quick line first.');
      return;
    }
    const title = initialContextTitle
      ? `Stillness Reflection — ${initialContextTitle}`
      : `Stillness Reflection (${new Date().toLocaleDateString()})`;
    onSaveJournalNote(title, parts.join('\n'), ['stillness', 'psychology', 'reflection']);
    const updated = recordStillnessSession({
      durationSec: 120,
      mode: 'reflect',
      hindrance: selectedHindrance || undefined,
      weatherBefore,
      weatherAfter,
      somaticTags: selectedSomatic,
      reflectionNote: reflectionText.trim() || undefined,
      wasHardClimb: weatherBefore === 'foggy' || weatherBefore === 'wired' || weatherBefore === 'heavy',
    });
    setLogs(updated);
    setReflectionText('');
    setSelectedSomatic([]);
    setBanner(ui.savedReflection);
  }

  function handleAddHabit() {
    if (!habitTitle.trim()) return;
    const next = upsertHabitRewire({
      mode: habitMode,
      title: habitTitle.trim(),
      cue: habitCue.trim() || 'Existing trigger',
      craving: habitMode === 'build' ? 'Steady progress' : 'Quick relief / distraction',
      response: habitResponse.trim() || '2-minute intentional action',
      reward: habitMode === 'build' ? 'Clean focus & peace' : 'Calm self-trust',
      implementationIntention: habitIntention.trim() || `When ${habitCue.trim() || 'trigger happens'}, I will ${habitResponse.trim() || 'take 1 calm step'}.`,
      identityVoteLabel: habitIdentity.trim() || 'Disciplined & steady steward',
    });
    setHabits(next);
    setHabitTitle('');
    setHabitCue('');
    setHabitResponse('');
    setHabitIntention('');
    setHabitIdentity('');
  }

  function launchWordSimmer(card: PsychologyCard) {
    const word = card.breathAnchorPair ? card.breathAnchorPair[0] : pickLoc(card.title, lang).split('(')[0].trim();
    setSimmerWord(word);
    setBridgeStyle('word_simmer');
    setDoor('meditate');
    setBanner(`Simmering on "${word}" — press Begin to breathe with this lens.`);
  }

  const ringScale = useMemo(() => {
    if (!running) return 0.72;
    if (phase === 'inhale') return 0.62 + phaseProgress * 0.36;
    if (phase === 'inhale2') return 0.98 + phaseProgress * 0.1;
    if (phase === 'hold') return 1.04;
    if (phase === 'exhale') return 1.04 - phaseProgress * 0.42;
    return 0.62;
  }, [running, phase, phaseProgress]);

  const phaseLabel = useMemo(() => {
    if (!running) return 'Ready';
    if (phase === 'inhale') return 'Breathe In';
    if (phase === 'inhale2') return 'Top-Off Inhale';
    if (phase === 'hold') return 'Hold Gently';
    if (phase === 'exhale') return 'Breathe Out';
    return 'Rest Still';
  }, [running, phase]);

  const sandwichStage = useMemo(() => {
    const total = Math.max(30, durationMin * 60);
    const pct = (total - remainingSec) / total;
    if (pct < 0.3) return { idx: 1, label: 'Phase 1 · Calm Body & Breath' };
    if (pct < 0.7) return { idx: 2, label: 'Phase 2 · Hold One Question Quietly' };
    return { idx: 3, label: 'Phase 3 · Settle & Capture Insight' };
  }, [durationMin, remainingSec]);

  const activeLooseningStep = LOOSENING_STEPS[Math.floor(((durationMin * 60 - remainingSec) / 30) % LOOSENING_STEPS.length)];
  const activePmrGroup = PMR_GROUPS[Math.floor(((durationMin * 60 - remainingSec) / 18) % PMR_GROUPS.length)];

  const cardCls = isDark
    ? 'border-white/12 bg-[#1c2b24] text-[#e6e4d8]'
    : 'border-[#ddd8c8] bg-white text-[#263e37]';
  const softCls = isDark
    ? 'border-white/10 bg-[#17241e] text-[#cfe0d5]'
    : 'border-[#e4dfd0] bg-[#f8f6ee] text-[#355249]';
  const inputCls = isDark
    ? 'border-white/15 bg-[#121c17] text-[#e6e4d8] placeholder:text-[#8ea69a]'
    : 'border-[#d6d0be] bg-[#fffdf8] text-[#263e37] placeholder:text-[#7c8a82]';

  if (eyesClosedOled && running) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-black px-6 py-10 text-[#6e8c7a] select-none"
        onClick={() => setEyesClosedOled(false)}
      >
        <div className="text-center">
          <div className="text-xs uppercase tracking-[0.2em] opacity-65">
            {wakeLockMode === 'wakelock'
              ? ui.oledWakeActive
              : wakeLockMode === 'audio-keepalive'
                ? ui.oledAudioKeep
                : ui.oledManual}
          </div>
          {wakeLockMode !== 'wakelock' && (
            <p className="mt-1 text-[10px] opacity-55">
              {ui.oledWarn}
            </p>
          )}
        </div>
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="h-3 w-3 rounded-full bg-[#4c755d] opacity-75" />
          <p className="text-xl font-medium tracking-wide text-[#8fb39d]">{phaseLabel}</p>
          <p className="font-mono text-2xl text-[#658472]">{formatClock(remainingSec)}</p>
          {bridgeStyle === 'anchor_phrase' && (
            <p className="max-w-xs text-sm italic opacity-70">
              {phase === 'exhale' || phase === 'rest' ? activeAnchorPhrase.exhale : activeAnchorPhrase.inhale}
            </p>
          )}
        </div>
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={e => {
              e.stopPropagation();
              setParkOpen(true);
              setEyesClosedOled(false);
            }}
            className="rounded-full border border-white/15 px-4 py-1.5 text-xs text-[#8fb39d]"
          >{ui.parkBtn}</button>
          <span className="text-[11px] opacity-45">{ui.tapToWake}</span>
        </div>
      </div>
    );
  }

  return (
    <SpatialRoomShell
      breadcrumbs={['Pocket PDA', 'Stillness Studio']}
      title={t('stillnessStudioTitle')}
      subtitle={t('stillnessStudioSubtitle')}
      onBack={() => {
        if (running) stopMeditationEarly();
        onClose();
      }}
      rightActions={
        <div className="flex items-center gap-1.5">
          <span className={`hidden items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold sm:inline-flex ${softCls}`}>
            <Mountain size={12} /> {mountainStats.elevationMeters}m Climb
          </span>
          <button
            type="button"
            onClick={() => setDoor('meditate')}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              door === 'meditate'
                ? 'border-[#45695a] bg-[#45695a] text-white'
                : softCls
            }`}
          >{ui.door1}</button>
          <button
            type="button"
            onClick={() => setDoor('reflect')}
            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              door === 'reflect'
                ? 'border-[#45695a] bg-[#45695a] text-white'
                : softCls
            }`}
          >
            <span>{ui.door2}</span>
            {openParked.length > 0 && (
              <span className="rounded-full bg-[#b96b3b] px-1.5 py-0.2 text-[10px] text-white">{openParked.length}</span>
            )}
          </button>
        </div>
      }
    >
      <div className="space-y-4 pb-20">
        {banner && (
          <div className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs ${softCls}`}>
            <span>{banner}</span>
            <button type="button" onClick={() => setBanner('')} aria-label="Dismiss" className="opacity-65 hover:opacity-100">
              <X size={14} />
            </button>
          </div>
        )}

        {door === 'meditate' && (
          <div className="space-y-4">
            {!running && (
              <section className={`rounded-2xl border p-4 shadow-sm ${cardCls}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold">Practice First — What Is Hitting You Right Now?</h2>
                    <p className="text-[11px] opacity-70">Optional 1-tap Shaolin hindrance check auto-picks your best cadence, or hit Begin straight away.</p>
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="opacity-65">Weather:</span>
                    {WEATHER_OPTIONS.map(w => (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => setWeatherBefore(prev => (prev === w.id ? undefined : w.id))}
                        className={`rounded-full border px-2 py-0.5 transition ${
                          weatherBefore === w.id ? 'border-[#45695a] bg-[#45695a] text-white' : softCls
                        }`}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {HINDRANCE_PROFILES.map(h => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => selectHindrance(h)}
                      className={`rounded-xl border px-2.5 py-1.5 text-left text-xs transition ${
                        selectedHindrance === h.id
                          ? 'border-[#45695a] bg-[#45695a] text-white'
                          : softCls
                      }`}
                    >
                      <span className="font-semibold">{pickLoc(h.title, lang)}</span>
                    </button>
                  ))}
                </div>

                {activeHindrance && (
                  <div className={`mt-2.5 rounded-xl border p-2.5 text-xs ${softCls}`}>
                    <p className="font-semibold">R.A.I.N. Step-Back Anchor:</p>
                    <p className="mt-0.5 opacity-90">{pickLoc(activeHindrance.rainStep4Safe, lang)}</p>
                  </div>
                )}
              </section>
            )}

            <section className={`rounded-2xl border p-5 shadow-sm ${cardCls}`}>
              {!running && (
                <div className="mb-4 grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider opacity-65">Cadence</label>
                    <select
                      value={cadenceId}
                      onChange={e => setCadenceId(e.target.value as BreathCadenceId)}
                      className={`w-full rounded-xl border px-3 py-2 text-xs font-medium ${inputCls}`}
                    >
                      {BREATH_CADENCES.map(c => (
                        <option key={c.id} value={c.id}>
                          {pickLoc(c.title, lang)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider opacity-65">Duration</label>
                    <div className="flex gap-1.5">
                      {[2, 5, 10, 15].map(m => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setDurationMin(m)}
                          className={`flex-1 rounded-xl border py-2 text-xs font-semibold ${
                            durationMin === m ? 'border-[#45695a] bg-[#45695a] text-white' : softCls
                          }`}
                        >
                          {m}m
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider opacity-65">Voice Guidance</label>
                    <div className="flex gap-1.5">
                      {([
                        ['guided', 'Guided'],
                        ['lightly', 'Light'],
                        ['unguided', 'Silent'],
                      ] as const).map(([id, lbl]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setGuidanceTier(id)}
                          className={`flex-1 rounded-xl border py-2 text-xs font-semibold ${
                            guidanceTier === id ? 'border-[#45695a] bg-[#45695a] text-white' : softCls
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {bridgeStyle !== 'none' && (
                <div className={`mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${softCls}`}>
                  <span>
                    <strong>Bridge Active:</strong>{' '}
                    {bridgeStyle === 'anchor_phrase'
                      ? `${activeAnchorPhrase.tradition} Breath-Anchor Phrase`
                      : bridgeStyle === 'sandwich'
                        ? sandwichStage.label
                        : `Word Simmer — "${simmerWord}"`}
                  </span>
                  <button type="button" onClick={() => setBridgeStyle('none')} className="text-[11px] underline opacity-75">
                    Pure Meditation
                  </button>
                </div>
              )}

              <div className="flex flex-col items-center justify-center py-4">
                {visualMode === 'ring' && (
                  <div className="relative flex h-56 w-56 items-center justify-center">
                    <svg viewBox="0 0 220 220" className="h-full w-full">
                      <circle cx="110" cy="110" r="95" fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1.5" />
                      <circle
                        cx="110"
                        cy="110"
                        r={82 * ringScale}
                        fill="#5f8f75"
                        fillOpacity={isDark ? '0.22' : '0.18'}
                        stroke="#6ea386"
                        strokeWidth="2.5"
                        style={{ transition: 'r 120ms linear' }}
                      />
                      <circle
                        cx="110"
                        cy="110"
                        r={54 * ringScale}
                        fill="#78ab8e"
                        fillOpacity="0.28"
                        style={{ transition: 'r 120ms linear' }}
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
                      <span className="text-base font-bold tracking-wide">{phaseLabel}</span>
                      <span className="mt-0.5 font-mono text-2xl font-semibold">{formatClock(remainingSec)}</span>
                      {bridgeStyle === 'word_simmer' && (
                        <span className="mt-1.5 rounded-full bg-[#45695a]/20 px-2.5 py-0.5 text-xs font-semibold">
                          {simmerWord}
                        </span>
                      )}
                      {bridgeStyle === 'anchor_phrase' && (
                        <span className="mt-1.5 max-w-[175px] text-[11px] italic opacity-85">
                          {phase === 'exhale' || phase === 'rest' ? activeAnchorPhrase.exhale : activeAnchorPhrase.inhale}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {visualMode === 'candle' && (
                  <div className="flex flex-col items-center gap-2 py-2">
                    <div className="relative flex h-44 w-44 items-center justify-center rounded-full bg-[#121916]">
                      <svg viewBox="0 0 120 140" className="h-36 w-32">
                        <ellipse cx="60" cy="52" rx={14 * (0.92 + ringScale * 0.14)} ry={24 * (0.9 + ringScale * 0.16)} fill="#f59e0b" fillOpacity="0.24" />
                        <path
                          d="M60 22 C70 40 72 56 60 66 C48 56 50 40 60 22 Z"
                          fill="#fbbf24"
                          opacity={0.85 + (phaseProgress % 0.15)}
                        />
                        <path d="M60 36 C65 46 65 56 60 62 C55 56 55 46 60 36 Z" fill="#fef3c7" />
                        <rect x="48" y="68" width="24" height="50" rx="4" fill="#e7e2d3" />
                      </svg>
                    </div>
                    <p className="text-sm font-semibold">{phaseLabel} · {formatClock(remainingSec)}</p>
                    <p className="text-[11px] opacity-70">Soft candle gaze (Trataka): rest eyes gently without straining.</p>
                  </div>
                )}

                {visualMode === 'horizon' && (
                  <div className="w-full max-w-md space-y-3 py-6 text-center">
                    <p className="text-xs uppercase tracking-widest opacity-65">Panoramic Peripheral Focus</p>
                    <div className="relative h-12 w-full overflow-hidden rounded-full border border-[#5f8f75]/35 bg-[#5f8f75]/10">
                      <div
                        className="mx-auto h-full rounded-full bg-[#5f8f75]/40 transition-all duration-150"
                        style={{ width: `${Math.round(ringScale * 88)}%` }}
                      />
                    </div>
                    <p className="text-lg font-bold">{phaseLabel} · <span className="font-mono">{formatClock(remainingSec)}</span></p>
                    <p className="text-[11px] opacity-70">Soften your stare to notice the left and right edges of the room at once.</p>
                  </div>
                )}

                {visualMode === 'ripple' && (
                  <div
                    onPointerDown={handleRippleTap}
                    className={`relative h-52 w-full max-w-md cursor-crosshair overflow-hidden rounded-2xl border select-none ${softCls}`}
                  >
                    {ripples.map(r => (
                      <span
                        key={r.id}
                        className="pointer-events-none absolute h-20 w-20 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full border-2 border-[#6ea386]/60"
                        style={{ left: `${r.x}%`, top: `${r.y}%` }}
                      />
                    ))}
                    <div className="pointer-events-none flex h-full flex-col items-center justify-center p-4 text-center">
                      <p className="text-sm font-bold">{phaseLabel} · {formatClock(remainingSec)}</p>
                      <p className="mt-1 text-xs opacity-70">Tap or glide slowly across the water—watch ripples fade back to stillness.</p>
                    </div>
                  </div>
                )}

                {visualMode === 'loosening' && (
                  <div className={`w-full max-w-md rounded-2xl border p-4 text-center ${softCls}`}>
                    <p className="text-xs font-bold uppercase tracking-wider opacity-70">Shi Heng Yi Body Activation Prep</p>
                    <p className="mt-2 text-base font-bold">{activeLooseningStep.title}</p>
                    <p className="mt-1 text-xs opacity-85">{activeLooseningStep.cue}</p>
                    <p className="mt-3 font-mono text-xl font-semibold">{formatClock(remainingSec)}</p>
                  </div>
                )}

                {visualMode === 'pmr' && (
                  <div className={`w-full max-w-md rounded-2xl border p-4 text-center ${softCls}`}>
                    <p className="text-xs font-bold uppercase tracking-wider opacity-70">Progressive Muscle Release</p>
                    <p className="mt-2 text-sm font-bold">{activePmrGroup}</p>
                    <p className="mt-3 font-mono text-xl font-semibold">{formatClock(remainingSec)}</p>
                  </div>
                )}

                {visualMode === 'beads' && (
                  <div className="flex flex-col items-center gap-3 py-3">
                    <div className="flex gap-1.5">
                      {([10, 33, 108] as const).map(n => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setBeadsTarget(n)}
                          className={`rounded-full border px-2.5 py-0.5 text-xs ${
                            beadsTarget === n ? 'border-[#45695a] bg-[#45695a] text-white' : softCls
                          }`}
                        >
                          {n} Beads
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next = beadsCount + 1;
                        setBeadsCount(next >= beadsTarget ? 0 : next);
                        if (hapticsEnabled) triggerBreathHaptic(next >= beadsTarget ? 'exhale' : 'hold');
                        if (next >= beadsTarget && bellsEnabled) playSingingBowl('mid', soundCfg.masterVolume);
                      }}
                      className="grid h-40 w-40 place-items-center rounded-full border-2 border-[#5f8f75] bg-[#5f8f75]/15 text-center active:scale-95"
                    >
                      <div>
                        <span className="block font-mono text-3xl font-bold">{beadsCount}</span>
                        <span className="text-xs opacity-70">of {beadsTarget} · Tap on exhale</span>
                      </div>
                    </button>
                  </div>
                )}

                {bridgeStyle === 'sandwich' && running && (
                  <div className={`mt-3 w-full max-w-md rounded-xl border p-3 text-center text-xs ${softCls}`}>
                    <p className="font-bold">{sandwichStage.label}</p>
                    {sandwichStage.idx >= 2 && <p className="mt-1 italic">&ldquo;{sandwichQuestion}&rdquo;</p>}
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  {!running ? (
                    <button
                      type="button"
                      onClick={startMeditation}
                      className="inline-flex items-center gap-2 rounded-full bg-[#45695a] px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#38574a]"
                    >
                      <Play size={16} /> Begin Stillness
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setPaused(p => !p)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold ${softCls}`}
                      >
                        {paused ? <Play size={14} /> : <Pause size={14} />}
                        {paused ? 'Resume' : 'Pause'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setEyesClosedOled(true)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold ${softCls}`}
                      >
                        <EyeOff size={14} /> Eyes-Closed OLED
                      </button>
                      <button
                        type="button"
                        onClick={stopMeditationEarly}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#a94d3b]/40 bg-[#a94d3b]/10 px-4 py-2 text-xs font-semibold text-[#c9634e]"
                      >
                        <Square size={13} /> End
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => setParkOpen(v => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium opacity-85 hover:opacity-100 ${softCls}`}
                  >
                    <Plus size={13} /> {ui.parkBtn.replace(/^\+\s*/, '')}
                  </button>
                </div>

                {parkOpen && (
                  <div className={`mt-3 flex w-full max-w-md items-center gap-2 rounded-xl border p-2 ${softCls}`}>
                    <input
                      type="text"
                      value={parkInput}
                      onChange={e => setParkInput(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') handleParkThoughtSubmit();
                      }}
                      placeholder={ui.parkPlaceholder}
                      className={`min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-xs ${inputCls}`}
                    />
                    {hasSpeechRecognition() && (
                      <button
                        type="button"
                        onClick={toggleMicForPark}
                        className={`rounded-lg border p-1.5 ${parkListening ? 'border-red-500 text-red-500' : softCls}`}
                        title="Speak distraction"
                      >
                        <Mic size={14} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleParkThoughtSubmit}
                      className="rounded-lg bg-[#45695a] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Park
                    </button>
                  </div>
                )}
                {parkOpen && parkInput.trim().length > 0 && (
                  <div className="mt-1.5 flex flex-wrap items-center justify-center gap-1.5">
                    <span className="text-[10px] opacity-65">{ui.orRouteNow}</span>
                    <HorizonRoutePicker
                      todayIso={todayIso}
                      compact
                      isDark={isDark}
                      onSelect={(horizon, dateIso) => {
                        dispatchHorizon(parkInput, 'Captured during Stillness Studio', horizon, dateIso);
                        setParkInput('');
                        setParkOpen(false);
                      }}
                    />
                  </div>
                )}

                <p className="mt-3 max-w-lg text-center text-[11px] leading-relaxed opacity-75">
                  <strong>{ui.breathScience}</strong> {pickLoc(activeCadence.whyItWorks, lang)}
                </p>
              </div>
            </section>

            <div className="grid gap-3 sm:grid-cols-2">
              <section className={`rounded-2xl border p-3.5 ${cardCls}`}>
                <button
                  type="button"
                  onClick={() => setMoreModesOpen(v => !v)}
                  className="flex w-full items-center justify-between text-left text-xs font-bold"
                >
                  <span className="inline-flex items-center gap-2">
                    <Flame size={15} /> More Visual, Somatic &amp; Bridge Modes
                  </span>
                  {moreModesOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </button>
                {moreModesOpen && (
                  <div className="mt-3 space-y-3 text-xs">
                    <div>
                      <p className="mb-1.5 text-[11px] font-semibold opacity-70">Sensory Focus Mode:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {([
                          ['ring', 'Breathing Ring'],
                          ['candle', 'Candle Gaze'],
                          ['horizon', 'Horizon Expander'],
                          ['ripple', 'Zen Ripple'],
                          ['loosening', 'Shaolin Warmup'],
                          ['pmr', 'Muscle Release'],
                          ['beads', 'Counting Beads'],
                        ] as const).map(([id, lbl]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setVisualMode(id)}
                            className={`rounded-lg border px-2.5 py-1 ${
                              visualMode === id ? 'border-[#45695a] bg-[#45695a] text-white' : softCls
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p className="mb-1.5 text-[11px] font-semibold opacity-70">{ui.optionalBridge}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {([
                          ['none', 'Pure Stillness'],
                          ['anchor_phrase', 'Breath-Anchor Phrase'],
                          ['sandwich', '3-Phase Sandwich'],
                          ['word_simmer', 'Word Simmer'],
                        ] as const).map(([id, lbl]) => (
                          <button
                            key={id}
                            type="button"
                            onClick={() => setBridgeStyle(id)}
                            className={`rounded-lg border px-2.5 py-1 ${
                              bridgeStyle === id ? 'border-[#45695a] bg-[#45695a] text-white' : softCls
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                      {bridgeStyle === 'anchor_phrase' && (
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="italic opacity-80">
                            {activeAnchorPhrase.inhale} {activeAnchorPhrase.exhale}
                          </span>
                          <button
                            type="button"
                            onClick={() => setAnchorPhraseIdx(i => (i + 1) % BREATH_ANCHOR_PHRASES.length)}
                            className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px]"
                          >
                            <RotateCcw size={11} /> Next
                          </button>
                        </div>
                      )}
                      {bridgeStyle === 'sandwich' && (
                        <input
                          type="text"
                          value={sandwichQuestion}
                          onChange={e => setSandwichQuestion(e.target.value)}
                          className={`mt-2 w-full rounded-lg border px-2.5 py-1.5 text-xs ${inputCls}`}
                          placeholder="Single question to hold silently in Phase 2…"
                        />
                      )}
                    </div>
                  </div>
                )}
              </section>

              <section className={`rounded-2xl border p-3.5 ${cardCls}`}>
                <button
                  type="button"
                  onClick={() => setSoundDrawerOpen(v => !v)}
                  className="flex w-full items-center justify-between text-left text-xs font-bold"
                >
                  <span className="inline-flex items-center gap-2">
                    {soundCfg.masterVolume > 0 ? <Volume2 size={15} /> : <VolumeX size={15} />}
                    Zero-File Soundscape Mixer &amp; Haptics
                  </span>
                  {soundDrawerOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </button>
                {soundDrawerOpen && (
                  <div className="mt-3 space-y-2.5 text-xs">
                    <div className="flex flex-wrap gap-2">
                      <label className="inline-flex items-center gap-1.5">
                        <input type="checkbox" checked={bellsEnabled} onChange={e => setBellsEnabled(e.target.checked)} />
                        Singing Bowl Bells
                      </label>
                      <label className="inline-flex items-center gap-1.5">
                        <input type="checkbox" checked={phaseToneEnabled} onChange={e => setPhaseToneEnabled(e.target.checked)} />
                        Breath Tone Cues
                      </label>
                      <label className="inline-flex items-center gap-1.5">
                        <input type="checkbox" checked={hapticsEnabled} onChange={e => setHapticsEnabled(e.target.checked)} />
                        Pixel Haptics
                      </label>
                    </div>

                    {([
                      ['rain', 'Soft Rain'],
                      ['waterfall', 'Waterfall Rumble'],
                      ['wind', 'Night Wind'],
                      ['drone', 'Bowl Drone'],
                      ['masterVolume', 'Master Volume'],
                    ] as const).map(([key, label]) => (
                      <div key={key} className="flex items-center gap-2">
                        <span className="w-28 text-[11px] opacity-80">{label}</span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={soundCfg[key]}
                          onChange={e => setSoundCfg(prev => ({ ...prev, [key]: Number(e.target.value) }))}
                          className="flex-1 accent-[#45695a]"
                        />
                      </div>
                    ))}

                    <div className="pt-1">
                      <p className="mb-1 inline-flex items-center gap-1 text-[11px] font-semibold">
                        <Headphones size={12} /> Binaural Beats (Headphones Required):
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {([
                          [0, 'Off'],
                          [6, '6 Hz Theta (Deep)'],
                          [10, '10 Hz Alpha (Calm)'],
                          [40, '40 Hz Gamma (Focus)'],
                        ] as const).map(([hz, lbl]) => (
                          <button
                            key={hz}
                            type="button"
                            onClick={() => setSoundCfg(prev => ({ ...prev, binauralHz: hz }))}
                            className={`rounded-lg border px-2 py-1 text-[11px] ${
                              soundCfg.binauralHz === hz ? 'border-[#45695a] bg-[#45695a] text-white' : softCls
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {door === 'reflect' && (
          <div className="space-y-4">
            {openParked.length > 0 && (
              <section className={`rounded-2xl border p-4 shadow-sm ${cardCls}`}>
                <div className="flex items-center justify-between">
                  <h2 className="inline-flex items-center gap-2 text-sm font-bold">
                    <Wind size={15} /> {ui.parkedTitle} ({openParked.length})
                  </h2>
                  <span className="text-[11px] opacity-65">{ui.parkedSub}</span>
                </div>
                <div className="mt-2.5 space-y-2">
                  {openParked.map(pt => (
                    <div key={pt.id} className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${softCls}`}>
                      <span className="font-medium">{pt.text}</span>
                      <HorizonRoutePicker
                        todayIso={todayIso}
                        compact
                        isDark={isDark}
                        onSelect={(horizon, dateIso) => {
                          dispatchHorizon(pt.text, `Captured in ${pt.source} stillness`, horizon, dateIso);
                          setParkedThoughts(resolveParkedThought(pt.id, 'tasked'));
                        }}
                        extraButtons={
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setReflectionText(prev => (prev ? `${prev}\n- ${pt.text}` : pt.text));
                                setParkedThoughts(resolveParkedThought(pt.id, 'noted'));
                                setBanner('Moved into your reflection draft below.');
                              }}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold ${cardCls}`}
                            >
                              <NotebookPen size={11} /> {ui.reflectBtn}
                            </button>
                            <button
                              type="button"
                              onClick={() => setParkedThoughts(resolveParkedThought(pt.id, 'released'))}
                              className="inline-flex items-center gap-1 rounded-lg border border-current/20 px-2 py-1 text-[10px] opacity-75 hover:opacity-100"
                            >
                              <Trash2 size={11} /> {ui.letGoBtn}
                            </button>
                          </>
                        }
                      />
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className={`rounded-2xl border p-4 shadow-sm ${cardCls}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="inline-flex items-center gap-2 text-sm font-bold">
                    <Brain size={16} /> Psychology, Habits &amp; Practical Wisdom
                  </h2>
                  <p className="text-[11px] opacity-70">Organized by 4 everyday moments—tap Expand on any card to study the brain science.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllBranches(v => !v)}
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold ${softCls}`}
                >
                  <SlidersHorizontal size={12} />
                  {showAllBranches ? 'Show 4 Moments' : 'Browse All 11 Branches'}
                </button>
              </div>

              {!showAllBranches ? (
                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {EVERYDAY_MOMENTS.map(m => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setSelectedBranch('ALL');
                        setActiveMoment(m.id);
                      }}
                      className={`rounded-xl border p-2.5 text-left transition ${
                        selectedBranch === 'ALL' && activeMoment === m.id
                          ? 'border-[#45695a] bg-[#45695a] text-white'
                          : softCls
                      }`}
                    >
                      <span className="block text-xs font-bold">{pickLoc(m.title, lang)}</span>
                      <span className="mt-0.5 block text-[10px] opacity-80">{pickLoc(m.subtitle, lang)}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedBranch('ALL')}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                      selectedBranch === 'ALL' ? 'border-[#45695a] bg-[#45695a] text-white' : softCls
                    }`}
                  >
                    By Moment
                  </button>
                  {PSYCHOLOGY_BRANCHES.map(b => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedBranch(b.id)}
                      title={pickLoc(b.summary, lang)}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                        selectedBranch === b.id ? 'border-[#45695a] bg-[#45695a] text-white' : softCls
                      }`}
                    >
                      {pickLoc(b.title, lang)}
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-3.5 space-y-2.5">
                {filteredCards.map(card => {
                  const expanded = Boolean(expandedCards[card.id]);
                  return (
                    <div key={card.id} className={`rounded-xl border p-3.5 ${softCls}`}>
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <span className="inline-block rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#386150] dark:text-[#98d4b4]">
                            {card.tradition}
                          </span>
                          <h3 className="mt-1 text-sm font-bold">{pickLoc(card.title, lang)}</h3>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => launchWordSimmer(card)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${cardCls}`}
                            title="Breathe silently with this lens"
                          >
                            <Sparkles size={11} /> Breathe With This
                          </button>
                        </div>
                      </div>

                      <p className="mt-1.5 text-xs leading-relaxed opacity-90">{pickLoc(card.prompt, lang)}</p>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setExpandedCards(prev => ({ ...prev, [card.id]: !prev[card.id] }))}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#2b5845] underline-offset-2 hover:underline dark:text-[#98d4b4]"
                        >
                          {expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                          {expanded ? ui.hideExplain : ui.expandExplain}
                        </button>

                        <button
                          type="button"
                          onClick={() => setRoutingCardId(prev => (prev === card.id ? null : card.id))}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold opacity-80 hover:opacity-100"
                        >
                          <ArrowRight size={11} /> {ui.twoMinBtn}
                        </button>
                      </div>
                      {routingCardId === card.id && (
                        <div className="mt-2 border-t border-current/10 pt-2">
                          <HorizonRoutePicker
                            todayIso={todayIso}
                            compact
                            isDark={isDark}
                            onSelect={(horizon, dateIso) => {
                              dispatchHorizon(pickLoc(card.twoMinAction, lang), pickLoc(card.title, lang), horizon, dateIso);
                              setRoutingCardId(null);
                            }}
                          />
                        </div>
                      )}

                      {expanded && (
                        <div className={`mt-2.5 space-y-2 rounded-xl border p-3 text-xs ${cardCls}`}>
                          <p className="leading-relaxed">
                            <strong>{ui.brainScience}</strong> {pickLoc(card.expandExplain, lang)}
                          </p>
                          <p className="leading-relaxed text-[#2b5845] dark:text-[#98d4b4]">
                            <strong>{ui.twoMinRep}</strong> {pickLoc(card.twoMinAction, lang)}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            <section className={`rounded-2xl border p-4 shadow-sm ${cardCls}`}>
              <button
                type="button"
                onClick={() => setToolsDrawerOpen(v => !v)}
                className="flex w-full items-center justify-between text-left text-sm font-bold"
              >
                <span className="inline-flex items-center gap-2">
                  <Activity size={16} /> Interactive Tools: H.A.L.T. · Atomic Habits Rewriter · Stoic Control Sorter
                </span>
                {toolsDrawerOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>

              {toolsDrawerOpen && (
                <div className="mt-4 space-y-5">
                  <div className={`rounded-xl border p-3 ${softCls}`}>
                    <p className="text-xs font-bold">1. H.A.L.T. Physical Baseline Check</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {([
                        ['hungry', 'Hungry'],
                        ['angry', 'Angry / Tense'],
                        ['lonely', 'Lonely / Isolated'],
                        ['tired', 'Tired / Low Sleep'],
                        ['water', 'Need Water'],
                      ] as const).map(([k, lbl]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setHaltChecks(prev => ({ ...prev, [k]: !prev[k] }))}
                          className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs ${
                            haltChecks[k] ? 'border-[#45695a] bg-[#45695a] text-white' : cardCls
                          }`}
                        >
                          {haltChecks[k] && <Check size={12} />} {lbl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={`rounded-xl border p-3 ${softCls}`}>
                    <p className="text-xs font-bold">2. Stoic &amp; Locus of Control Sorter</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={controlInput}
                        onChange={e => setControlInput(e.target.value)}
                        placeholder="Add a stressor or worry…"
                        className={`min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-xs ${inputCls}`}
                      />
                      <select
                        value={controlBucket}
                        onChange={e => setControlBucket(e.target.value as 'in' | 'out')}
                        className={`rounded-lg border px-2 py-1.5 text-xs ${inputCls}`}
                      >
                        <option value="in">In My Control</option>
                        <option value="out">Outside My Control</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          if (!controlInput.trim()) return;
                          setControlItems(prev => [...prev, { id: String(Date.now()), text: controlInput.trim(), bucket: controlBucket }]);
                          setControlInput('');
                        }}
                        className="rounded-lg bg-[#45695a] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Sort
                      </button>
                    </div>
                    {controlItems.length > 0 && (
                      <div className="mt-2.5 grid gap-2 sm:grid-cols-2 text-xs">
                        <div className={`rounded-lg border p-2 ${cardCls}`}>
                          <p className="font-bold text-[#2b5845] dark:text-[#98d4b4]">In My Control (Act)</p>
                          <ul className="mt-1 space-y-1">
                            {controlItems.filter(i => i.bucket === 'in').map(i => (
                              <li key={i.id} className="flex items-center justify-between gap-1">
                                <span>• {i.text}</span>
                                <button type="button" onClick={() => setControlItems(p => p.filter(x => x.id !== i.id))} className="opacity-55 hover:opacity-100"><X size={11} /></button>
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div className={`rounded-lg border p-2 ${cardCls}`}>
                          <p className="font-bold opacity-75">Outside My Control (Release)</p>
                          <ul className="mt-1 space-y-1">
                            {controlItems.filter(i => i.bucket === 'out').map(i => (
                              <li key={i.id} className="flex items-center justify-between gap-1">
                                <span>• {i.text}</span>
                                <button type="button" onClick={() => setControlItems(p => p.filter(x => x.id !== i.id))} className="opacity-55 hover:opacity-100"><X size={11} /></button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className={`rounded-xl border p-3 ${softCls}`}>
                    <p className="text-xs font-bold">3. Atomic Habits Rewriter &amp; Identity Votes</p>
                    <div className="mt-2 grid gap-2 sm:grid-cols-2">
                      <select
                        value={habitMode}
                        onChange={e => setHabitMode(e.target.value as 'build' | 'break')}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs ${inputCls}`}
                      >
                        <option value="build">Build Good Habit (4 Laws)</option>
                        <option value="break">Break / Overcome Habit (Invert 4 Laws)</option>
                      </select>
                      <input
                        type="text"
                        value={habitTitle}
                        onChange={e => setHabitTitle(e.target.value)}
                        placeholder="Habit name (e.g., 10-min morning reading)"
                        className={`rounded-lg border px-2.5 py-1.5 text-xs ${inputCls}`}
                      />
                      <input
                        type="text"
                        value={habitCue}
                        onChange={e => setHabitCue(e.target.value)}
                        placeholder="Cue / Trigger (e.g., after morning coffee)"
                        className={`rounded-lg border px-2.5 py-1.5 text-xs ${inputCls}`}
                      />
                      <input
                        type="text"
                        value={habitResponse}
                        onChange={e => setHabitResponse(e.target.value)}
                        placeholder="2-Min Replacement Response"
                        className={`rounded-lg border px-2.5 py-1.5 text-xs ${inputCls}`}
                      />
                      <input
                        type="text"
                        value={habitIntention}
                        onChange={e => setHabitIntention(e.target.value)}
                        placeholder="When [X], I will [Y]…"
                        className={`rounded-lg border px-2.5 py-1.5 text-xs ${inputCls}`}
                      />
                      <input
                        type="text"
                        value={habitIdentity}
                        onChange={e => setHabitIdentity(e.target.value)}
                        placeholder="Identity vote (e.g., Steady scholar)"
                        className={`rounded-lg border px-2.5 py-1.5 text-xs ${inputCls}`}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAddHabit}
                      className="mt-2 rounded-lg bg-[#45695a] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Save Habit Loop
                    </button>

                    {habits.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {habits.map(h => (
                          <div key={h.id} className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2.5 text-xs ${cardCls}`}>
                            <div className="min-w-0">
                              <p className="font-bold">
                                [{h.mode === 'build' ? 'Build' : 'Break'}] {h.title}
                              </p>
                              <p className="text-[11px] opacity-75">
                                {h.implementationIntention} · Identity: <em>{h.identityVoteLabel}</em>
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setHabits(castHabitIdentityVote(h.id))}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#45695a] px-2.5 py-1 text-[11px] font-semibold text-white"
                              >
                                <CheckCircle2 size={12} /> Vote ({h.votes})
                              </button>
                              <button
                                type="button"
                                onClick={() => setHabits(deleteHabitRewire(h.id))}
                                className="rounded-lg border p-1 opacity-60 hover:opacity-100"
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>

            <section className={`rounded-2xl border p-4 shadow-sm ${cardCls}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 text-sm font-bold">
                  <Compass size={15} /> Check-In &amp; Save Reflection to Journal
                </h2>
                <span className="text-[11px] opacity-75">
                  {ui.mountainClimb} <strong>{mountainStats.totalSessions}</strong> {ui.climbsWord} ·{' '}
                  <strong>{mountainStats.hardClimbs}</strong> rainy/hard days ·{' '}
                  <strong>{mountainStats.elevationMeters}m</strong>
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold opacity-75">After Shift:</span>
                {WEATHER_OPTIONS.map(w => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setWeatherAfter(prev => (prev === w.id ? undefined : w.id))}
                    className={`rounded-full border px-2.5 py-0.5 ${
                      weatherAfter === w.id ? 'border-[#45695a] bg-[#45695a] text-white' : softCls
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {SOMATIC_CHIPS.map(chip => {
                  const active = selectedSomatic.includes(chip);
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() =>
                        setSelectedSomatic(prev => (active ? prev.filter(c => c !== chip) : [...prev, chip]))
                      }
                      className={`rounded-full border px-2.5 py-1 text-[11px] ${
                        active ? 'border-[#45695a] bg-[#45695a] text-white' : softCls
                      }`}
                    >
                      {chip}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-col gap-2">
                <textarea
                  rows={3}
                  value={reflectionText}
                  onChange={e => setReflectionText(e.target.value)}
                  placeholder="Speak or jot 1–3 honest sentences (saved directly into Notes & Journal)…"
                  className={`w-full rounded-xl border px-3 py-2 text-xs ${inputCls}`}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {hasSpeechRecognition() ? (
                    <button
                      type="button"
                      onClick={toggleMicForReflect}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                        reflectListening ? 'border-red-500 text-red-500' : softCls
                      }`}
                    >
                      <Mic size={13} /> {reflectListening ? 'Listening… Tap to Stop' : 'Voice Reflection'}
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    onClick={handleSaveReflectionToJournal}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#45695a] px-4 py-2 text-xs font-semibold text-white"
                  >
                    <Eye size={13} /> Save to Journal &amp; Log Climb
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>
    </SpatialRoomShell>
  );
}
