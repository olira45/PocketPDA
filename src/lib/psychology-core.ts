import type { AppLang } from './i18n';
import { toLocalDateIso } from './pda-db';

export type EverydayMomentId =
  | 'starting_up'
  | 'staying_locked_in'
  | 'breaking_loop'
  | 'closing_rewiring';

export type PsychologyBranchId =
  | 'atomic_habits'
  | 'metacognition'
  | 'neurodivergence'
  | 'neurobiology'
  | 'cbt_act'
  | 'dbt_ifs'
  | 'physical_halt'
  | 'relational_peace'
  | 'learning_transfer'
  | 'flow_meaning'
  | 'biases_sleep';

export type WisdomTraditionTag =
  | 'Psychology'
  | 'Neurobiology'
  | 'Shaolin · Shi Heng Yi'
  | 'Confucian'
  | 'Taoist'
  | 'Stoic';

export type HindranceId = 'craving' | 'aversion' | 'dullness' | 'restlessness' | 'doubt';

export type BreathCadenceId = 'phys_sigh' | 'box' | 'coherent' | 'unwind_478' | 'morning_wake';

export interface LocalizedTriplet {
  en: string;
  es: string;
  fr: string;
}

export interface EverydayMomentMeta {
  id: EverydayMomentId;
  title: LocalizedTriplet;
  subtitle: LocalizedTriplet;
}

export interface PsychologyBranchMeta {
  id: PsychologyBranchId;
  title: LocalizedTriplet;
  summary: LocalizedTriplet;
}

export interface PsychologyCard {
  id: string;
  branch: PsychologyBranchId;
  moment: EverydayMomentId;
  tradition: WisdomTraditionTag;
  title: LocalizedTriplet;
  prompt: LocalizedTriplet;
  expandExplain: LocalizedTriplet;
  twoMinAction: LocalizedTriplet;
  breathAnchorPair?: [string, string];
  keywords: string[];
}

export interface BreathCadence {
  id: BreathCadenceId;
  title: LocalizedTriplet;
  subtitle: LocalizedTriplet;
  inhaleSec: number;
  inhaleTopOffSec?: number; // For Physiological Sigh double-inhale
  holdSec: number;
  exhaleSec: number;
  restSec: number;
  whyItWorks: LocalizedTriplet;
}

export interface HindranceProfile {
  id: HindranceId;
  title: LocalizedTriplet;
  signal: LocalizedTriplet;
  rainStep4Safe: LocalizedTriplet;
  recommendedCadence: BreathCadenceId;
  recommendedCardId: string;
}

export interface ParkedThought {
  id: string;
  text: string;
  source: 'stillness' | 'reader' | 'wednesday' | 'parlor';
  createdAt: number;
  status: 'open' | 'tasked' | 'noted' | 'released';
}

export interface HabitRewireItem {
  id: string;
  mode: 'build' | 'break';
  title: string;
  cue: string;
  craving: string;
  response: string;
  reward: string;
  implementationIntention: string;
  identityVoteLabel: string;
  votes: number;
  createdAt: number;
  lastVotedAt?: number;
}

export interface StillnessSessionLog {
  id: string;
  date: string;
  durationSec: number;
  mode: 'meditate' | 'reflect' | 'bridge';
  cadenceId?: BreathCadenceId;
  hindrance?: HindranceId;
  weatherBefore?: 'foggy' | 'wired' | 'heavy' | 'steady';
  weatherAfter?: 'foggy' | 'wired' | 'heavy' | 'steady';
  somaticTags: string[];
  reflectionNote?: string;
  wasHardClimb: boolean; // Rainy/hard day bonus on Mountain Climb
  createdAt: number;
}

export const PARKED_THOUGHTS_KEY = 'pocket-library-parked-thoughts-v1';
export const STILLNESS_LOG_KEY = 'pocket-library-stillness-log-v1';
export const HABIT_REWIRE_KEY = 'pocket-library-habits-v1';

export function pickLoc(t: LocalizedTriplet, lang: AppLang): string {
  return t[lang] || t.en;
}

export const EVERYDAY_MOMENTS: EverydayMomentMeta[] = [
  {
    id: 'starting_up',
    title: { en: '1. Starting Up', es: '1. Arrancar', fr: '1. Démarrer' },
    subtitle: {
      en: 'Check physical basics (H.A.L.T.), lower startup friction & spark focus',
      es: 'Revisa lo físico (H.A.L.T.), baja la fricción y activa el enfoque',
      fr: 'Vérifier le corps (H.A.L.T.), réduire la friction et lancer le focus',
    },
  },
  {
    id: 'staying_locked_in',
    title: { en: '2. Staying Locked In', es: '2. Mantener el Foco', fr: '2. Rester Concentré' },
    subtitle: {
      en: 'Protect deep hyperfocus, clear attention residue & pace your energy',
      es: 'Protege el hiperenfoque, limpia residuos mentales y dosifica tu energía',
      fr: 'Protéger l’hyperfocus, nettoyer les résidus mentaux et doser l’énergie',
    },
  },
  {
    id: 'breaking_loop',
    title: { en: '3. Breaking a Loop or Storm', es: '3. Romper un Bucle', fr: '3. Briser une Boucle' },
    subtitle: {
      en: 'Separate structure from looping, cool down first & examine thoughts',
      es: 'Distingue orden de bucle, calma el cuerpo primero y examina la idea',
      fr: 'Distinguer structure et boucle, apaiser le corps puis examiner',
    },
  },
  {
    id: 'closing_rewiring',
    title: { en: '4. Closing & Rewiring', es: '4. Cerrar y Reprogramar', fr: '4. Clore & Reprogrammer' },
    subtitle: {
      en: 'Audit habits, celebrate honest effort & clear loops before sleep',
      es: 'Audita hábitos, valora el esfuerzo real y vacía la mente al dormir',
      fr: 'Auditer les habitudes, noter l’effort réel et apaiser avant le sommeil',
    },
  },
];

export const PSYCHOLOGY_BRANCHES: PsychologyBranchMeta[] = [
  {
    id: 'atomic_habits',
    title: { en: 'Habits & Rewiring', es: 'Hábitos y Reprogramación', fr: 'Habitudes & Reprogrammation' },
    summary: {
      en: 'Atomic Habits 4 Laws, cues, friction & identity votes',
      es: '4 Leyes de Hábitos Atómicos, señales, fricción y votos de identidad',
      fr: '4 Lois des Habitudes Atomiques, signaux, friction et votes d’identité',
    },
  },
  {
    id: 'metacognition',
    title: { en: 'Metacognition', es: 'Metacognición', fr: 'Métacognition' },
    summary: {
      en: 'Air-traffic control above thoughts, System 1 vs. 2 & working memory',
      es: 'Control aéreo mental, Sistema 1 vs. 2 y memoria de trabajo',
      fr: 'Tour de contrôle mentale, Système 1 vs 2 et mémoire de travail',
    },
  },
  {
    id: 'neurodivergence',
    title: { en: 'ADHD, OCD & Hyperfocus', es: 'TDAH, TOC e Hiperenfoque', fr: 'TDAH, TOC & Hyperfocus' },
    summary: {
      en: 'Channeling energy, spotlight focus & precision without checking loops',
      es: 'Canalizar energía, foco profundo y orden sin bucles de comprobación',
      fr: 'Canaliser l’énergie, focus profond et ordre sans boucles de vérification',
    },
  },
  {
    id: 'neurobiology',
    title: { en: 'Neurobiology', es: 'Neurobiología', fr: 'Neurobiologie' },
    summary: {
      en: 'Vagus nerve, Hebb’s Law, dopamine baselines & 90-min ultradian cycles',
      es: 'Nervio vago, Ley de Hebb, dopamina basal y ciclos ultradianos',
      fr: 'Nerf vague, loi de Hebb, dopamine basale et cycles ultradiens',
    },
  },
  {
    id: 'cbt_act',
    title: { en: 'CBT & ACT', es: 'TCC y ACT', fr: 'TCC & ACT' },
    summary: {
      en: 'Thinking-trap checks, affect labeling & unhooking toward your values',
      es: 'Trampas mentales, nombrar emociones y actuar según tus valores',
      fr: 'Pièges de pensée, nommer l’émotion et agir selon ses valeurs',
    },
  },
  {
    id: 'dbt_ifs',
    title: { en: 'DBT & Protective Parts', es: 'DBT y Partes Protectoras', fr: 'TCD & Parts Protectrices' },
    summary: {
      en: 'Body-first crisis reset, opposite action & calming the inner critic',
      es: 'Regulación física primero, acción opuesta y diálogo con la autocrítica',
      fr: 'Régulation corporelle d’abord, action opposée et dialogue intérieur',
    },
  },
  {
    id: 'physical_halt',
    title: { en: 'Physical Basics (H.A.L.T.)', es: 'Base Física (H.A.L.T.)', fr: 'Base Physique (H.A.L.T.)' },
    summary: {
      en: 'Hungry, Angry, Lonely, Tired & water before blaming willpower',
      es: 'Hambre, enojo, soledad, cansancio y agua antes de culpar la voluntad',
      fr: 'Faim, colère, solitude, fatigue et eau avant de blâmer la volonté',
    },
  },
  {
    id: 'relational_peace',
    title: { en: 'Relational & Peace', es: 'Relacional y Paz', fr: 'Relationnel & Paix' },
    summary: {
      en: 'Calm de-escalation, steel-manning & dignity over ego defense',
      es: 'Desescalada serena, entender el mejor argumento ajeno y dignidad',
      fr: 'Désescalade calme, reformulation fidèle et dignité avant l’ego',
    },
  },
  {
    id: 'learning_transfer',
    title: { en: 'Learning & Teaching', es: 'Aprendizaje y Enseñanza', fr: 'Apprentissage & Transfert' },
    summary: {
      en: 'Active recall, Feynman check, scaffolding & worked examples',
      es: 'Recuerdo activo, método Feynman, andamiaje y ejemplos guiados',
      fr: 'Rappel actif, méthode Feynman, étayage et exemples guidés',
    },
  },
  {
    id: 'flow_meaning',
    title: { en: 'Flow & Meaning', es: 'Flujo y Sentido', fr: 'Flow & Sens' },
    summary: {
      en: 'Challenge-skill edge, autonomy/competence & Viktor Frankl’s pause',
      es: 'Equilibrio reto-habilidad, autonomía/competencia y la pausa de Frankl',
      fr: 'Équilibre défi-compétence, autonomie et l’espace de Viktor Frankl',
    },
  },
  {
    id: 'biases_sleep',
    title: { en: 'Biases & Sleep', es: 'Sesgos y Sueño', fr: 'Biais & Sommeil' },
    summary: {
      en: 'Spotlight effect, negativity bias, 3 Ps & cognitive shuffling',
      es: 'Efecto foco, sesgo negativo, las 3 P y barajado cognitivo nocturno',
      fr: 'Effet projecteur, biais négatif, les 3 P et brassage cognitif',
    },
  },
];

export const BREATH_CADENCES: BreathCadence[] = [
  {
    id: 'phys_sigh',
    title: { en: 'Physiological Sigh (Rapid Brake)', es: 'Suspiro Fisiológico', fr: 'Soupir Physiologique' },
    subtitle: {
      en: 'Double nose inhale + long mouth exhale — fastest stress drop (~90s)',
      es: 'Doble inhalación nasal + exhalación larga — baja el estrés rápido',
      fr: 'Double inspiration nasale + longue expiration — frein rapide',
    },
    inhaleSec: 2.5,
    inhaleTopOffSec: 1.3,
    holdSec: 0.8,
    exhaleSec: 6.2,
    restSec: 1,
    whyItWorks: {
      en: 'The second quick inhale pops open collapsed tiny lung sacs (alveoli), maximizing CO₂ offload on the long exhale. Extended exhales stimulate the vagus nerve to slow heart rate within 2–3 cycles.',
      es: 'La segunda inhalación reabre alvéolos colapsados y acelera la salida de CO₂ en la exhalación larga, activando el freno vagal sobre el ritmo cardíaco.',
      fr: 'La seconde inspiration rouvre les alvéoles et accélère l’évacuation du CO₂ à l’expiration longue, stimulant le frein vagal du cœur.',
    },
  },
  {
    id: 'box',
    title: { en: 'Box Breathing (4–4–4–4)', es: 'Respiración Cuadrada (4–4–4–4)', fr: 'Respiration Carrée (4–4–4–4)' },
    subtitle: {
      en: 'Steady composure before exams, hard talks, or high-pressure tasks',
      es: 'Temple firme antes de exámenes o conversaciones difíciles',
      fr: 'Calme stable avant un examen ou un moment exigeant',
    },
    inhaleSec: 4,
    holdSec: 4,
    exhaleSec: 4,
    restSec: 4,
    whyItWorks: {
      en: 'Equal-sided pacing stabilizes blood CO₂ tolerance and occupies just enough working memory with counting to interrupt anxious prediction loops without draining energy.',
      es: 'El ritmo simétrico estabiliza la tolerancia al CO₂ y ocupa la atención justa para cortar bucles de anticipación ansiosa sin adormecerte.',
      fr: 'Le rythme symétrique stabilise la tolérance au CO₂ et occupe juste assez l’attention pour couper les boucles anxieuses.',
    },
  },
  {
    id: 'coherent',
    title: { en: 'Coherent Rhythm (5.5s / 5.5s)', es: 'Ritmo Coherente (5.5s / 5.5s)', fr: 'Cohérence Cardiaque (5.5s / 5.5s)' },
    subtitle: {
      en: 'Resonance breathing (~5.5 breaths/min) for sustained calm focus',
      es: 'Respiración de resonancia (~5.5/min) para enfoque sereno',
      fr: 'Respiration de résonance (~5.5/min) pour un focus serein',
    },
    inhaleSec: 5.5,
    holdSec: 0,
    exhaleSec: 5.5,
    restSec: 0,
    whyItWorks: {
      en: 'Around 5.5–6 breaths per minute synchronizes heart rate variability (HRV) with blood-pressure baroreflex loops, creating calm alertness ideal for deep study.',
      es: 'Cerca de 5.5–6 respiraciones por minuto sincroniza la variabilidad cardíaca (VFC), generando alerta serena ideal para estudiar.',
      fr: 'Environ 5,5 cycles par minute synchronise la variabilité cardiaque (VFC), créant une vigilance calme idéale pour étudier.',
    },
  },
  {
    id: 'unwind_478',
    title: { en: '4–7–8 Deep Unwind', es: '4–7–8 Descanso Profundo', fr: '4–7–8 Détente Profonde' },
    subtitle: {
      en: 'Heavy parasympathetic downshift before sleep or after a wired evening',
      es: 'Freno parasimpático intenso antes de dormir',
      fr: 'Frein parasympathique profond avant le sommeil',
    },
    inhaleSec: 4,
    holdSec: 7,
    exhaleSec: 8,
    restSec: 1,
    whyItWorks: {
      en: 'Exhaling twice as long as inhaling tilts the autonomic balance strongly toward parasympathetic rest-and-digest recovery.',
      es: 'Exhalar el doble de tiempo que inhalar inclina el sistema nervioso hacia recuperación parasimpática profunda.',
      fr: 'Expirer deux fois plus longtemps qu’inspirer oriente nettement le système nerveux vers la récupération.',
    },
  },
  {
    id: 'morning_wake',
    title: { en: 'Morning Reset (4–2–4)', es: 'Despertar Claro (4–2–4)', fr: 'Réveil Clair (4–2–4)' },
    subtitle: {
      en: 'Crisp oxygenation to clear brain fog without caffeine jitter',
      es: 'Oxigenación clara para despejar la niebla mental',
      fr: 'Oxygénation nette pour dissiper le brouillard mental',
    },
    inhaleSec: 4,
    holdSec: 2,
    exhaleSec: 4,
    restSec: 0,
    whyItWorks: {
      en: 'A clean, slightly brisk cadence boosts oxygen turnover and postural alertness while keeping the nervous system steady.',
      es: 'Un ritmo limpio y ágil eleva la alerta postural y la claridad sin acelerar el pulso en exceso.',
      fr: 'Un rythme net augmente la vigilance posturale et la clarté mentale sans agitation.',
    },
  },
];

export const HINDRANCE_PROFILES: HindranceProfile[] = [
  {
    id: 'restlessness',
    title: { en: 'Restlessness / Monkey Mind', es: 'Inquietud Mental', fr: 'Agitation Mentale' },
    signal: {
      en: 'Jumping between 5 tabs or thoughts; hard to sit still',
      es: 'Saltando entre mil ideas; cuesta quedarse quieto',
      fr: 'Sauter d’une pensée à l’autre ; mal à rester posé',
    },
    rainStep4Safe: {
      en: 'Step back from the storm: I notice restless energy moving through me—I can observe it without chasing every thought.',
      es: 'Paso atrás ante la tormenta: noto energía inquieta pasando por mí; puedo observarla sin perseguir cada idea.',
      fr: 'Recul face à la tempête : je remarque cette agitation sans poursuivre chaque pensée.',
    },
    recommendedCadence: 'box',
    recommendedCardId: 'psy-attention-residue',
  },
  {
    id: 'aversion',
    title: { en: 'Irritation / Resistance', es: 'Irritación / Resistencia', fr: 'Irritation / Résistance' },
    signal: {
      en: 'Frustrated, resisting what is right in front of you, tense jaw/shoulders',
      es: 'Frustrado o resistiendo lo que tienes delante; mandíbula tensa',
      fr: 'Frustré, en lutte contre la situation ; mâchoire tendue',
    },
    rainStep4Safe: {
      en: 'Step back from the storm: This wave of anger is a signal, not my master—I do not have to obey every impulse.',
      es: 'Paso atrás: esta ola de enojo es una señal, no mi dueña; no tengo que obedecer cada impulso.',
      fr: 'Recul : cette vague de colère est un signal, pas un ordre ; je peux l’observer sans y obéir.',
    },
    recommendedCadence: 'phys_sigh',
    recommendedCardId: 'psy-affect-labeling',
  },
  {
    id: 'dullness',
    title: { en: 'Heavy / Brain Fog', es: 'Pesadez / Niebla Mental', fr: 'Lourdeur / Brouillard' },
    signal: {
      en: 'Sluggish, putting off a start, low drive',
      es: 'Lento, posponiendo el arranque, poca chispa',
      fr: 'Mou, du mal à démarrer, énergie basse',
    },
    rainStep4Safe: {
      en: 'Step back from the storm: Heaviness is temporary weather, not who I am—one small physical step breaks inertia.',
      es: 'Paso atrás: la pesadez es clima temporal, no mi identidad; un paso físico pequeño rompe la inercia.',
      fr: 'Recul : la lourdeur est une météo passagère ; un petit pas physique brise l’inertie.',
    },
    recommendedCadence: 'morning_wake',
    recommendedCardId: 'psy-halt-check',
  },
  {
    id: 'craving',
    title: { en: 'Craving / Distraction Pull', es: 'Antojo / Distracción', fr: 'Envie / Distraction' },
    signal: {
      en: 'Pulled toward scrolling, snacks, or easy dopamine hits',
      es: 'Tentado por el teléfono o recompensas rápidas',
      fr: 'Attiré par le défilement ou la dopamine facile',
    },
    rainStep4Safe: {
      en: 'Step back from the storm: An urge rises and falls like a wave in 90 seconds if I watch it instead of feeding it.',
      es: 'Paso atrás: un impulso sube y baja como una ola si lo observo sin alimentarlo.',
      fr: 'Recul : une envie monte et retombe comme une vague si je l’observe sans la nourrir.',
    },
    recommendedCadence: 'coherent',
    recommendedCardId: 'psy-dopamine-baseline',
  },
  {
    id: 'doubt',
    title: { en: 'Doubt / Over-Checking', es: 'Duda / Re-chequeo', fr: 'Doute / Sur-vérification' },
    signal: {
      en: 'Second-guessing yourself or re-checking a detail repeatedly',
      es: 'Dudando demasiado o revisando un detalle una y otra vez',
      fr: 'Hésiter sans fin ou revérifier le même détail',
    },
    rainStep4Safe: {
      en: 'Step back from the storm: Doubt asks for endless certainty; steady trust takes the next faithful step at 90%.',
      es: 'Paso atrás: la duda exige certeza infinita; la serenidad da el siguiente paso fiel.',
      fr: 'Recul : le doute exige une certitude absolue ; la paix avance d’un pas fidèle.',
    },
    recommendedCadence: 'box',
    recommendedCardId: 'psy-precision-vs-loop',
  },
];

export const BREATH_ANCHOR_PHRASES: Array<{ id: string; tradition: WisdomTraditionTag; inhale: string; exhale: string }> = [
  {
    id: 'ba-muddy-water',
    tradition: 'Taoist',
    inhale: 'Let the muddy water…',
    exhale: '…sit still until it clears.',
  },
  {
    id: 'ba-control',
    tradition: 'Stoic',
    inhale: 'Release what I cannot control…',
    exhale: '…steady my hands for what I can.',
  },
  {
    id: 'ba-wave',
    tradition: 'Shaolin · Shi Heng Yi',
    inhale: 'Notice the wave rising…',
    exhale: '…step back and let it pass.',
  },
  {
    id: 'ba-frankl',
    tradition: 'Psychology',
    inhale: 'Between stimulus and response…',
    exhale: '…I choose my steady answer.',
  },
  {
    id: 'ba-confucius',
    tradition: 'Confucian',
    inhale: 'Examine today with honesty…',
    exhale: '…practice tomorrow with peace.',
  },
];

export const PSYCHOLOGY_CARDS: PsychologyCard[] = [
  // 1. STARTING UP
  {
    id: 'psy-halt-check',
    branch: 'physical_halt',
    moment: 'starting_up',
    tradition: 'Neurobiology',
    title: { en: 'H.A.L.T. Physical Gate First', es: 'Filtro Físico H.A.L.T.', fr: 'Bilan Physique H.A.L.T.' },
    prompt: {
      en: 'Before blaming willpower or reframing thoughts, check: Am I Hungry, Angry, Lonely, Tired, or Dehydrated?',
      es: 'Antes de culpar tu voluntad, revisa: ¿Tienes Hambre, Enojo, Soledad, Cansancio o Sed?',
      fr: 'Avant de blâmer la volonté, vérifie : Faim, Colère, Solitude, Fatigue ou Soif ?',
    },
    expandExplain: {
      en: 'Prefrontal executive control runs on glucose, hydration, and sleep restoration. Even mild dehydration or a 5-hour sleep deficit mimics ADHD scatter and emotional irritability—trying to solve low blood sugar with a philosophy lecture fails every time.',
      es: 'La corteza prefrontal depende de hidratación, glucosa y sueño. La deshidratación leve o dormir poco imita falta de foco e irritabilidad.',
      fr: 'Le cortex préfrontal dépend de l’hydratation, du glucose et du sommeil. Le manque de sommeil imite le manque de concentration.',
    },
    twoMinAction: {
      en: 'Drink one full glass of water, eat real protein if hungry, or take a 10-minute reset before forcing focus.',
      es: 'Bebe un vaso grande de agua, come algo real o descansa 10 minutos antes de exigirte.',
      fr: 'Bois un grand verre d’eau, prends une vraie collation ou repose-toi 10 minutes.',
    },
    keywords: ['halt', 'tired', 'hungry', 'water', 'sleep', 'brain fog', 'energy', 'physical'],
  },
  {
    id: 'psy-two-min-rule',
    branch: 'atomic_habits',
    moment: 'starting_up',
    tradition: 'Psychology',
    title: { en: 'The 2-Minute Rule & Implementation Intentions', es: 'Regla de 2 Minutos e Intención', fr: 'Règle des 2 Minutes & Intention' },
    prompt: {
      en: 'Shrink the intimidating task down to a 2-minute entry door and name the exact trigger: "When [X], I will [2-min step]."',
      es: 'Reduce la tarea a una entrada de 2 minutos y fija la señal: "Cuando pase [X], haré [paso de 2 min]."',
      fr: 'Réduis la tâche à une entrée de 2 minutes et fixe le déclencheur : « Quand [X], je ferai [pas de 2 min]. »',
    },
    expandExplain: {
      en: 'The brain’s amygdala perceives big, vague projects as threats, creating task-initiation paralysis ("Wall of Awful"). Peter Gollwitzer’s implementation-intention research shows pre-deciding the exact When/Where bypasses indecision, and James Clear’s 2-Minute Rule lets kinetic momentum take over once you start.',
      es: 'Las metas vagas activan resistencia en la amígdala. Pre-decidir Cuándo/Dónde y empezar con 2 minutos vence la parálisis inicial.',
      fr: 'Les tâches vagues déclenchent une résistance. Pré-décider Quand/Où et lancer 2 minutes brise l’inertie.',
    },
    twoMinAction: {
      en: 'Open the document, write just the title + 3 rough bullets, and give yourself permission to stop after 2 minutes.',
      es: 'Abre el documento, escribe solo el título y 3 puntos, con permiso de parar a los 2 minutos.',
      fr: 'Ouvre le document, écris le titre + 3 puces, avec la permission d’arrêter après 2 minutes.',
    },
    keywords: ['atomic habits', '2 minute', 'procrastination', 'start', 'initiation', 'implementation intention'],
  },
  {
    id: 'psy-adhd-sparks',
    branch: 'neurodivergence',
    moment: 'starting_up',
    tradition: 'Psychology',
    title: { en: 'Interest-Based Spark Dial (ADHD Energy)', es: 'Chispas de Energía (TDAH)', fr: 'Étincelles d’Énergie (TDAH)' },
    prompt: {
      en: 'Boring tasks stall an interest-driven engine. Which spark can you add right now: Novelty, Challenge, Urgency (short timer), or Meaning?',
      es: 'Lo aburrido frena un motor de alta energía. ¿Qué chispa agregas hoy: Novedad, Reto, Reloj corto o Propósito?',
      fr: 'L’ennui bloque un moteur vif. Quelle étincelle ajouter : Nouveauté, Défi, Minuteur court ou Sens ?',
    },
    expandExplain: {
      en: 'Clinician William Dodson notes that ADHD nervous systems mobilize around Interest, Challenge, Novelty, and Urgency rather than abstract "importance." Adding a 12-minute countdown sprint or turning a dull chore into a clean race works *with* your neurochemistry instead of shaming it.',
      es: 'Un sistema nervioso tipo TDAH se enciende con Interés, Reto, Novedad o Urgencia más que por "deber". Un sprint de 12 minutos enciende ese motor.',
      fr: 'Un cerveau TDAH s’allume par l’Intérêt, le Défi, la Nouveauté ou l’Urgence. Un sprint de 12 minutes active ce moteur.',
    },
    twoMinAction: {
      en: 'Set a 10-minute timer and see how cleanly you can knock out just the first micro-chunk.',
      es: 'Pon un cronómetro de 10 minutos y compite contigo para completar solo el primer bloque.',
      fr: 'Lance un minuteur de 10 minutes pour achever le tout premier bloc.',
    },
    keywords: ['adhd', 'energy', 'spark', 'novelty', 'challenge', 'bored', 'motivation'],
  },
  {
    id: 'psy-shoshin-practice',
    branch: 'learning_transfer',
    moment: 'starting_up',
    tradition: 'Shaolin · Shi Heng Yi',
    title: { en: 'Practice First, Theory After (Shi Heng Yi)', es: 'Práctica Primero, Teoría Después', fr: 'Pratique d’Abord, Théorie Ensuite' },
    prompt: {
      en: 'Where am I using "preparing and reading" as a comfortable excuse to delay taking the first physical rep?',
      es: '¿Dónde estoy usando "leer y preparar" como excusa cómoda para no hacer la primera repetición?',
      fr: 'Où est-ce que j’utilise « lire et préparer » pour retarder la première vraie action ?',
    },
    expandExplain: {
      en: 'Pseudo-productivity happens when organizing tools gives a small dopamine hit that feels like real work. Both Shaolin mastery and behavioral science agree: insight follows action far more reliably than action follows endless planning.',
      es: 'La pseudo-productividad da dopamina por organizar sin ejecutar. Tanto el entrenamiento Shaolin como la psicología confirman que la claridad real viene tras actuar.',
      fr: 'La pseudo-productivité donne l’illusion d’avancer en planifiant sans agir. La clarté vient de la pratique réelle.',
    },
    twoMinAction: {
      en: 'Close extra tabs and perform one unpolished real rep right now.',
      es: 'Cierra pestañas extra y haz una sola repetición real sin pulir.',
      fr: 'Ferme les onglets en trop et fais une vraie action imparfaite maintenant.',
    },
    keywords: ['shi heng yi', 'shaolin', 'practice first', 'pseudo-productivity', 'action'],
  },

  // 2. STAYING LOCKED IN
  {
    id: 'psy-attention-residue',
    branch: 'metacognition',
    moment: 'staying_locked_in',
    tradition: 'Psychology',
    title: { en: 'Clearing Attention Residue', es: 'Limpiar Residuo de Atención', fr: 'Nettoyer le Résidu d’Attention' },
    prompt: {
      en: 'Did I jump straight from one stressful thing into study/reading without closing the previous mental tab?',
      es: '¿Salté de algo estresante directo a estudiar sin cerrar la pestaña mental anterior?',
      fr: 'Ai-je sauté d’une tâche stressante à l’étude sans fermer l’onglet mental précédent ?',
    },
    expandExplain: {
      en: 'Prof. Sophie Leroy proved that when you switch rapidly from Task A to Task B, a "residue" of Task A lingers in working memory, cutting analytical performance sharply. A 60-second boundary ritual (park open loops + 3 deep exhales) sweeps the desk clean.',
      es: 'Sophie Leroy demostró que al cambiar rápido de tarea queda un residuo mental de la anterior. Cerrar el ciclo con 3 exhalaciones limpia la memoria de trabajo.',
      fr: 'Sophie Leroy a montré qu’un changement brusque laisse un résidu mental qui réduit la concentration. Trois respirations nettoient la mémoire de travail.',
    },
    twoMinAction: {
      en: 'Park whatever is still nagging you from earlier, take 3 slow breaths, and state your 1 target for this block.',
      es: 'Aparca lo pendiente anterior, respira 3 veces lento y nombra 1 solo objetivo.',
      fr: 'Dépose ce qui traîne, prends 3 respirations lentes et nomme 1 seul objectif.',
    },
    keywords: ['attention residue', 'focus', 'switching', 'working memory', 'study', 'exam'],
  },
  {
    id: 'psy-hyperfocus-checkpoint',
    branch: 'neurodivergence',
    moment: 'staying_locked_in',
    tradition: 'Psychology',
    title: { en: 'Hyperfocus Guardrail & Gentle Off-Ramp', es: 'Guardián de Hiperenfoque', fr: 'Garde-Fou d’Hyperfocus' },
    prompt: {
      en: 'Your spotlight focus is locked in—great! At your chosen checkpoint: water check, jaw/shoulder drop, and confirm you are still aimed at the right goal.',
      es: 'Tu foco está a fondo—¡bien! En este punto de control: agua, relaja hombros y confirma que sigues en la meta correcta.',
      fr: 'Ton hyperfocus est actif ! À ce point de contrôle : eau, épaules relâchées et cap vérifié.',
    },
    expandExplain: {
      en: 'Hyperfocus is a tremendous cognitive asset, yet time-blindness can keep you sprinting past meals, hydration, or higher priorities. Metacognitive checkpoints preserve flow without letting momentum crash into exhaustion.',
      es: 'El hiperenfoque es un superpoder, pero la ceguera temporal puede llevarte al agotamiento. Pausas breves cuidan el motor sin romper el ritmo.',
      fr: 'L’hyperfocus est un atout majeur, mais sans repère temporel il mène à l’épuisement. Une micro-pause préserve l’élan.',
    },
    twoMinAction: {
      en: 'Stand up for 30 seconds, sip water, and ask: "Is this still the highest-value thing right now?"',
      es: 'Ponte de pie 30 segundos, toma agua y pregunta: "¿Sigue siendo esto lo más importante?"',
      fr: 'Lève-toi 30 secondes, bois de l’eau et demande : « Est-ce toujours la priorité ? »',
    },
    keywords: ['hyperfocus', 'time blindness', 'metacognition', 'flow', 'checkpoint'],
  },
  {
    id: 'psy-flow-calibration',
    branch: 'flow_meaning',
    moment: 'staying_locked_in',
    tradition: 'Psychology',
    title: { en: 'Flow Channel Calibration', es: 'Calibración de Estado de Flujo', fr: 'Calibration du Flow' },
    prompt: {
      en: 'Am I bored (challenge too low) or anxious (challenge too overwhelming)? Adjust one dial to hit the edge of your skill.',
      es: '¿Estoy aburrido (reto bajo) o ansioso (reto abrumador)? Ajusta una variable para entrar en zona de flujo.',
      fr: 'Suis-je ennuyé (défi trop bas) ou anxieux (défi trop grand) ? Ajuste un cran pour entrer en Flow.',
    },
    expandExplain: {
      en: 'Mihaly Csikszentmihalyi showed Flow emerges when challenge sits roughly 4%–10% above current comfort. If anxious, break the problem into smaller worked steps; if bored, raise the constraint (teach it back without notes, or beat the timer).',
      es: 'Csikszentmihalyi mostró que el Flujo nace cuando el reto supera ligeramente tu comodidad. Si agobia, divide; si aburre, añade un límite claro.',
      fr: 'Csikszentmihalyi a montré que le Flow naît juste au-dessus du confort. Trop dur : découpe. Trop facile : ajoute une contrainte.',
    },
    twoMinAction: {
      en: 'Either split the current task in half (if anxious) or try explaining it from memory (if bored).',
      es: 'Divide la tarea a la mitad (si agobia) o explícala de memoria (si aburre).',
      fr: 'Divise la tâche par deux (si stress) ou explique-la de mémoire (si ennui).',
    },
    keywords: ['flow', 'bored', 'overwhelmed', 'challenge', 'skill', 'focus'],
  },
  {
    id: 'psy-active-feynman',
    branch: 'learning_transfer',
    moment: 'staying_locked_in',
    tradition: 'Psychology',
    title: { en: 'Active Recall & Scaffolding Transfer', es: 'Recuerdo Activo y Andamiaje', fr: 'Rappel Actif & Étayage' },
    prompt: {
      en: 'Close the page for 60 seconds: How would I explain this concept step-by-step to a younger brother without textbook jargon?',
      es: 'Cierra la página 60 segundos: ¿Cómo lo explicaría paso a paso en palabras sencillas?',
      fr: 'Ferme la page 60 secondes : comment l’expliquer simplement étape par étape ?',
    },
    expandExplain: {
      en: 'Passive rereading creates the "illusion of competence" because words look familiar. Forced retrieval (Testing Effect) plus Vygotsky/Lasallian scaffolding—simple building blocks first, then worked examples—forces neural consolidation and exposes exactly where understanding is thin.',
      es: 'Releer crea ilusión de dominio. Recuperar de memoria y explicar con bloques simples consolida la huella sináptica y muestra lagunas reales.',
      fr: 'Relire crée une illusion de maîtrise. Le rappel actif et l’étayage par étapes consolident la mémoire et révèlent les lacunes.',
    },
    twoMinAction: {
      en: 'Write or speak 3 plain sentences summarizing the core idea without peeking at the source.',
      es: 'Escribe o di 3 frases simples resumiendo la idea sin mirar el texto.',
      fr: 'Écris ou dis 3 phrases simples de mémoire sans regarder la source.',
    },
    keywords: ['feynman', 'active recall', 'study', 'scaffolding', 'teaching', 'flashcards', 'memory'],
  },

  // 3. BREAKING A LOOP OR STORM
  {
    id: 'psy-precision-vs-loop',
    branch: 'neurodivergence',
    moment: 'breaking_loop',
    tradition: 'Psychology',
    title: { en: 'Precision vs. Looping Check (OCD Guardrail)', es: 'Precisión vs. Bucle (TOC)', fr: 'Précision vs Boucle (TOC)' },
    prompt: {
      en: 'Ask cleanly: "Is tweaking this again making life freer and clearer, or am I soothing anxiety by checking a 5th time?"',
      es: 'Pregunta con claridad: "¿Ajustar esto otra vez da libertad real, o solo calma ansiedad por revisar?"',
      fr: 'Demande clairement : « Retoucher cela me libère-t-il vraiment, ou est-ce juste pour calmer une tension ? »',
    },
    expandExplain: {
      en: 'Structured organization serves your mission; compulsive checking feeds an endless demand for 100% certainty. In Exposure & Response Prevention (ERP) science, tolerating minor imperfection for 5 minutes teaches your threat-detection circuit that uncertainty is survivable.',
      es: 'El orden sirve a tu meta; la comprobación compulsiva exige certeza absoluta. Tolerar un 90% seguro reentrena el circuito de alarma.',
      fr: 'L’ordre sert ton objectif ; la vérification compulsive réclame 100 % de certitude. Tolérer 90 % rééduque le circuit d’alarme.',
    },
    twoMinAction: {
      en: 'Declare this item "Done Enough (90%)" right now, move on, and let your brain feel the sky didn’t fall.',
      es: 'Declara este detalle "Suficientemente Bien (90%)" ahora y sigue adelante.',
      fr: 'Déclare ce détail « Assez Bien (90 %) » maintenant et passe à la suite.',
    },
    keywords: ['ocd', 'loop', 'checking', 'perfectionism', 'precision', 'certainty', 'erp'],
  },
  {
    id: 'psy-affect-labeling',
    branch: 'cbt_act',
    moment: 'breaking_loop',
    tradition: 'Neurobiology',
    title: { en: 'Name It to Tame It (Affect Labeling)', es: 'Nombrar para Calmar', fr: 'Nommer pour Apaiser' },
    prompt: {
      en: 'Replace vague "I feel awful" with 2 precise words (e.g., "overstretched & apprehensive" or "irritated & tired").',
      es: 'Cambia "me siento fatal" por 2 palabras exactas (ej. "saturado y aprensivo").',
      fr: 'Remplace « je me sens mal » par 2 mots précis (ex. « surchargé et inquiet »).',
    },
    expandExplain: {
      en: 'UCLA neuroscientist Matthew Lieberman showed via fMRI that putting precise words on an emotion shifts neural activity away from the amygdala and engages the right ventrolateral prefrontal cortex—acting like an internal biological brake.',
      es: 'Matthew Lieberman demostró que etiquetar emociones con precisión reduce la activación de la amígdala y enciende el freno prefrontal.',
      fr: 'Matthew Lieberman a montré que nommer précisément une émotion calme l’amygdale et active le cortex préfrontal.',
    },
    twoMinAction: {
      en: 'Name the exact feeling + 1 root trigger in a single neutral sentence.',
      es: 'Nombra la emoción exacta y su detonante en una sola frase neutral.',
      fr: 'Nomme l’émotion exacte et son déclencheur en une phrase neutre.',
    },
    keywords: ['affect labeling', 'emotions', 'amygdala', 'anger', 'stress', 'granularity'],
  },
  {
    id: 'psy-cbt-traps',
    branch: 'cbt_act',
    moment: 'breaking_loop',
    tradition: 'Psychology',
    title: { en: 'CBT Thinking-Trap Cross-Exam', es: 'Detector de Trampas Mentales', fr: 'Pièges de Pensée (TCC)' },
    prompt: {
      en: 'Spot the trap: Catastrophizing, All-or-Nothing, Mind Reading, or Emotional Reasoning? Now ask: "What is the actual hard evidence?"',
      es: '¿Catastrofismo, Todo-o-Nada, Leer Mentes o Razonamiento Emocional? ¿Cuál es la evidencia real?',
      fr: 'Catastrophisme, Tout-ou-Rien, Lecture de Pensée ou Raisonnement Émotionnel ? Quelle est la preuve réelle ?',
    },
    expandExplain: {
      en: 'The brain evolved a negativity bias—over-predicting worst-case social or academic threats kept ancestors alive, yet creates false alarms today. Cross-examining a hot thought like a fair friend restores accurate proportion.',
      es: 'El cerebro exagera peligros para protegerte. Examinar la evidencia como harías con un buen amigo devuelve proporción real.',
      fr: 'Le cerveau surestime les menaces par survie. Examiner les faits comme pour un ami rétablit la juste mesure.',
    },
    twoMinAction: {
      en: 'Write one balanced counter-sentence: "Even if X happens, the realistic outcome is…"',
      es: 'Escribe una frase equilibrada: "Incluso si pasa X, lo más realista es…"',
      fr: 'Écris une phrase réaliste : « Même si X arrive, l’issue la plus probable est… »',
    },
    keywords: ['cbt', 'catastrophizing', 'mind reading', 'thinking trap', 'worry', 'evidence'],
  },
  {
    id: 'psy-act-defusion',
    branch: 'cbt_act',
    moment: 'breaking_loop',
    tradition: 'Psychology',
    title: { en: 'ACT Unhooking & Choice Point', es: 'Desenganche ACT y Punto de Elección', fr: 'Défusion ACT & Point de Choix' },
    prompt: {
      en: 'Prefix the sticky thought: "I notice my mind is replaying the story that…" Then pick one small Toward-Values step.',
      es: 'Ponle prefijo: "Noto que mi mente está repitiendo la historia de que…" Luego da un paso hacia tus valores.',
      fr: 'Préfixe la pensée : « Je remarque que mon esprit rejoue l’histoire que… » Puis choisis un pas vers tes valeurs.',
    },
    expandExplain: {
      en: 'Suppressing thoughts triggers the "White Bear" rebound effect—fighting a thought makes it louder. Cognitive defusion treats thoughts like passing radio chatter rather than commands, freeing you to choose actions anchored in your values.',
      es: 'Reprimir un pensamiento lo amplifica (efecto Oso Blanco). Desengancharte lo trata como ruido de radio, liberándote para actuar con sentido.',
      fr: 'Supprimer une pensée la renforce. La défusion traite les pensées comme une radio en fond et te rend ta liberté d’action.',
    },
    twoMinAction: {
      en: 'Label the mental radio station ("Doom FM" or "Perfectionist Radio") and do one tiny values-aligned action anyway.',
      es: 'Ponle nombre a la emisora mental y da un paso pequeño hacia lo que valoras.',
      fr: 'Nomme la station mentale (« Radio Catastrophe ») et fais un petit pas fidèle à tes valeurs.',
    },
    keywords: ['act', 'defusion', 'unhook', 'values', 'rumination', 'spiral'],
  },
  {
    id: 'psy-dbt-tipp',
    branch: 'dbt_ifs',
    moment: 'breaking_loop',
    tradition: 'Neurobiology',
    title: { en: 'Above-Threshold Override (DBT TIPP & Opposite Action)', es: 'Regulación Física DBT (TIPP)', fr: 'Régulation Physique DBT (TIPP)' },
    prompt: {
      en: 'At 8–10 intensity, drop logic for 90 seconds: cold water on face, 30s brisk movement, or long exhale—then test Opposite Action.',
      es: 'En intensidad 8–10, pausa el análisis 90s: agua fría en la cara, movimiento breve o exhalación larga; luego prueba Acción Opuesta.',
      fr: 'À intensité 8–10, coupe l’analyse 90s : eau fraîche, mouvement vif ou longue expiration, puis Action Opposée.',
    },
    expandExplain: {
      en: 'High adrenaline suppresses prefrontal logic—trying to debate a 9/10 panic or anger spike only frustrates you. Cold temperature triggers the mammalian dive reflex; paced breathing resets arousal; then Opposite Action counters biological urges (avoidance/attack) gently.',
      es: 'Con adrenalina alta la lógica se apaga. El agua fría activa el reflejo de inmersión; respirar lento baja el pulso; la Acción Opuesta rompe el impulso.',
      fr: 'Sous forte adrénaline, la logique décroche. Le froid déclenche le réflexe d’immersion ; l’expiration calme et l’Action Opposée inversent l’élan.',
    },
    twoMinAction: {
      en: 'Splash cool water or run 3 cycles of Physiological Sigh before replying to anyone.',
      es: 'Lávate la cara con agua fresca o haz 3 Suspiros Fisiológicos antes de responder.',
      fr: 'Passe de l’eau fraîche sur le visage ou fais 3 Soupirs Physiologiques avant de répondre.',
    },
    keywords: ['dbt', 'tipp', 'opposite action', 'panic', 'anger', 'overwhelmed', 'crisis'],
  },
  {
    id: 'psy-ifs-parts',
    branch: 'dbt_ifs',
    moment: 'breaking_loop',
    tradition: 'Psychology',
    title: { en: 'Inner-Critic / Protective-Part Check', es: 'Diálogo con la Parte Protectora', fr: 'Dialogue avec la Part Protectrice' },
    prompt: {
      en: 'When harsh self-criticism or avoidance kicks in, ask that inner voice: "What are you trying to protect me from right now?"',
      es: 'Cuando surja autocrítica dura, pregúntale: "¿De qué estás intentando protegerme ahora mismo?"',
      fr: 'Quand l’autocritique frappe, demande-lui : « De quoi essaies-tu de me protéger en ce moment ? »',
    },
    expandExplain: {
      en: 'Internal Family Systems (IFS) observes that inner critics are rarely malicious—they are clumsy alarm guards trying to protect you from shame, rejection, or failure. Respecting their intent while taking back leadership calms internal gridlock fast.',
      es: 'La autocrítica suele ser una alarma torpe intentando evitar vergüenza o fracaso. Reconocer su intención baja la guerra interna.',
      fr: 'L’autocritique est souvent une alarme maladroite qui veut éviter la honte ou l’échec. Reconnaître son intention calme la tension.',
    },
    twoMinAction: {
      en: 'Write 1 calm reply to that anxious part: "Thank you for trying to protect me; I’ve got this next small step."',
      es: 'Escribe una respuesta serena: "Gracias por cuidar de mí; yo me encargo del siguiente paso."',
      fr: 'Écris une réponse calme : « Merci de vouloir me protéger ; je gère la prochaine petite étape. »',
    },
    keywords: ['ifs', 'inner critic', 'shame', 'perfectionism', 'parts', 'self-talk'],
  },
  {
    id: 'psy-stoic-control',
    branch: 'flow_meaning',
    moment: 'breaking_loop',
    tradition: 'Stoic',
    title: { en: 'Dichotomy of Control & Locus Sorter', es: 'Dicotomía de Control', fr: 'Dichotomie du Contrôle' },
    prompt: {
      en: 'Split what is weighing on you cleanly into two columns: "In My Control (Action/Attitude)" vs. "Outside My Control (Let Go)."',
      es: 'Divide lo que te pesa en dos columnas: "En mi control" vs. "Fuera de mi control".',
      fr: 'Sépare ce qui pèse en deux colonnes : « Sous mon contrôle » vs « Hors de mon contrôle ».',
    },
    expandExplain: {
      en: 'In psychology, Julian Rotter’s Locus of Control and Viktor Frankl’s space between stimulus and response echo Epictetus: pouring energy into uncontrollable outcomes breeds helplessness, while narrowing focus strictly onto your own effort and character restores agency.',
      es: 'El Locus de Control (Rotter) confirma a Epicteto: gastar energía en lo incontrolable produce impotencia; enfocarla en tu respuesta devuelve poder real.',
      fr: 'Le Locus de Contrôle rejoint Épictète : s’épuiser sur l’incontrôlable crée l’impuissance ; se concentrer sur sa réponse rend l’autonomie.',
    },
    twoMinAction: {
      en: 'Use the 2-column Control Sorter below or name 1 single controllable action for the next hour.',
      es: 'Usa el clasificador de 2 columnas abajo o elige 1 acción controlable para esta hora.',
      fr: 'Utilise le trieur à 2 colonnes ci-dessous ou choisis 1 action maîtrisable.',
    },
    breathAnchorPair: ['Release what I cannot control…', '…steady my hands for what I can.'],
    keywords: ['stoic', 'epictetus', 'control', 'locus', 'frankl', 'worry', 'helplessness'],
  },
  {
    id: 'psy-tao-muddy-water',
    branch: 'neurobiology',
    moment: 'breaking_loop',
    tradition: 'Taoist',
    title: { en: 'Muddy Water & Default Mode Reset (Wu Wei)', es: 'Agua Turbia y Calma (Wu Wei)', fr: 'Eau Trouble & Calme (Wu Wei)' },
    prompt: {
      en: 'You cannot clear muddy water by stirring it faster. What situation today needs stillness rather than another frantic poke?',
      es: 'No aclaras el agua turbia agitándola más. ¿Qué asunto hoy necesita reposo en vez de otro golpe impulsivo?',
      fr: 'On ne clarifie pas l’eau trouble en l’agitant davantage. Qu’est-ce qui demande du recul aujourd’hui ?',
    },
    expandExplain: {
      en: 'Over-rumination keeps the brain’s Default Mode Network spinning in high-stress loops. Stepping back for 3 minutes of quiet lets subcortical emotional noise settle so executive clarity surfaces naturally without forcing.',
      es: 'La rumiación mantiene hiperactiva la Red Neuronal por Defecto. Tres minutos de silencio permiten que el ruido emocional se asiente solo.',
      fr: 'La rumination maintient le Réseau du Mode Par Défaut en surchauffe. Trois minutes de calme laissent la clarté remonter.',
    },
    twoMinAction: {
      en: 'Sort your mental pile into "Act Now" vs. "Let Settle Until Tomorrow."',
      es: 'Separa tu lista en "Actuar ahora" vs. "Dejar reposar hasta mañana".',
      fr: 'Trie ta pile entre « Agir maintenant » et « Laisser reposer jusqu’à demain ».',
    },
    breathAnchorPair: ['Let the muddy water…', '…sit still until it clears.'],
    keywords: ['tao', 'wu wei', 'muddy water', 'overthinking', 'default mode', 'settle'],
  },
  {
    id: 'psy-relational-peace',
    branch: 'relational_peace',
    moment: 'breaking_loop',
    tradition: 'Psychology',
    title: { en: 'Calm De-Escalation & Steel-Manning', es: 'Desescalada y Mejor Versión Ajena', fr: 'Désescalade & Reformulation Fidèle' },
    prompt: {
      en: 'Before replying in friction: Did the conversation shift from truth-seeking to ego defense? Reflect back the strongest version of their point.',
      es: 'Antes de responder con tensión: ¿Pasó de buscar verdad a defender el ego? Resume la mejor versión de su punto.',
      fr: 'Avant de répondre sous tension : cherche-t-on la vérité ou l’ego ? Reformule d’abord le meilleur de son point.',
    },
    expandExplain: {
      en: 'When people feel misheard, threat circuitry locks them into defensive rigidity. Peace Studies & communication research show that accurately summarizing the best version of someone else’s concern—while separating human dignity from a flawed argument—drops defensiveness fast.',
      es: 'Cuando alguien se siente incomprendido se atrinchera. Validar su dignidad y resumir su mejor argumento desactiva la defensa.',
      fr: 'Se sentir incompris fige la défense. Respecter la dignité de l’autre et résumer loyalement son point apaise le conflit.',
    },
    twoMinAction: {
      en: 'Draft 1 calm opening sentence: "If I understand you fairly, your main concern is…"',
      es: 'Redacta una frase inicial serena: "Si te entiendo bien, tu preocupación principal es…"',
      fr: 'Prépare une phrase calme : « Si je te comprends bien, ton souci principal est… »',
    },
    keywords: ['peace', 'conflict', 'listening', 'de-escalation', 'argument', 'relational', 'ego'],
  },

  // 4. CLOSING & REWIRING
  {
    id: 'psy-habit-loop-extinction',
    branch: 'atomic_habits',
    moment: 'closing_rewiring',
    tradition: 'Psychology',
    title: { en: 'Habit Loop Debugger & Extinction Burst', es: 'Depurador de Hábito y Estallido', fr: 'Débogueur d’Habitude & Sursaut' },
    prompt: {
      en: 'Inspect one habit: Cue → Craving → Response → Reward. Keep the cue & healthy reward, swap only the response—and expect an Extinction Burst.',
      es: 'Revisa un hábito: Señal → Deseo → Respuesta → Recompensa. Cambia solo la respuesta y prevé el Estallido de Extinción.',
      fr: 'Inspecte une habitude : Signal → Envie → Réponse → Récompense. Change la réponse et anticipe le Sursaut d’Extinction.',
    },
    expandExplain: {
      en: 'Because Hebb’s Law ("neurons that fire together wire together") builds myelinated highways, starving an old habit often makes the brain pound harder on the cue right before letting go—called an Extinction Burst (like hammering a vending machine that stopped dropping candy). Knowing that flare-up means rewiring is succeeding keeps you steady.',
      es: 'Al cortar un hábito viejo, el cerebro suele pedirlo con más fuerza justo antes de soltarlo (Estallido de Extinción). Esa subida indica que la reprogramación está funcionando.',
      fr: 'En coupant une vieille habitude, le cerveau insiste plus fort juste avant de lâcher (Sursaut d’Extinction). C’est le signe que le recâblage agit.',
    },
    twoMinAction: {
      en: 'Log one habit cue you noticed today in the Habit Rewriter below and pick your replacement 2-minute response.',
      es: 'Registra una señal de hábito de hoy abajo y elige tu respuesta de reemplazo de 2 minutos.',
      fr: 'Note un signal d’habitude d’aujourd’hui ci-dessous et choisis ta réponse de remplacement.',
    },
    keywords: ['atomic habits', 'extinction burst', 'habit loop', 'cue', 'craving', 'reward', 'myelination', 'hebb'],
  },
  {
    id: 'psy-dopamine-baseline',
    branch: 'neurobiology',
    moment: 'closing_rewiring',
    tradition: 'Neurobiology',
    title: { en: 'Dopamine Baseline & Identity Votes', es: 'Dopamina Basal y Votos de Identidad', fr: 'Dopamine Basale & Votes d’Identité' },
    prompt: {
      en: 'Notice which habits spiked cheap dopamine today only to leave you flat afterward—vs. effort-first actions that raised your steady baseline.',
      es: 'Nota qué hábitos dieron dopamina barata y bajón después, frente al esfuerzo sano que dejó paz firme.',
      fr: 'Repère ce qui a donné un pic creux vs l’effort sain qui a laissé une base solide.',
    },
    expandExplain: {
      en: 'Neuroscience shows dopamine works on a balance seesaw: sharp artificial spikes (endless feeds) push the baseline temporarily below neutral afterward, making real study feel painful. Small daily "Identity Votes" paired with effort-first satisfaction rebuild steady drive.',
      es: 'La dopamina funciona como un balancín: picos artificiales hunden la base después. Pequeños votos de identidad tras el esfuerzo reconstruyen tu motivación.',
      fr: 'La dopamine fonctionne en balançoire : les pics faciles abaissent la base ensuite. De petits votes d’identité restaurent l’élan.',
    },
    twoMinAction: {
      en: 'Cast 1 deliberate "Identity Vote" in the Habit tracker for an honest rep you finished today.',
      es: 'Registra 1 "Voto de Identidad" por una repetición honesta que completaste hoy.',
      fr: 'Enregistre 1 « Vote d’Identité » pour une action honnête accomplie aujourd’hui.',
    },
    keywords: ['dopamine', 'scrolling', 'baseline', 'identity vote', 'neuroplasticity', 'craving'],
  },
  {
    id: 'psy-confucian-3checks',
    branch: 'metacognition',
    moment: 'closing_rewiring',
    tradition: 'Confucian',
    title: { en: 'Zengzi’s Daily Three Checks (Metacognitive Mirror)', es: 'Los 3 Exámenes Diarios de Zengzi', fr: 'Les 3 Examens Quotidiens de Zengzi' },
    prompt: {
      en: '1) Did I give honest best effort today? 2) Was I trustworthy in my word? 3) Did I actually practice what I studied?',
      es: '1) ¿Di mi mejor esfuerzo honesto hoy? 2) ¿Fui fiel a mi palabra? 3) ¿Practiqué lo que estudié?',
      fr: '1) Ai-je donné un effort honnête ? 2) Ai-je tenu ma parole ? 3) Ai-je pratiqué ce que j’ai étudié ?',
    },
    expandExplain: {
      en: 'Confucius’s student Zengzi used this 3-point evening mirror over 2,400 years ago. In modern psychology, self-consistency monitoring bridges the "intention-behavior gap" cleanly—with zero self-hatred, just honest calibration.',
      es: 'Zengzi usaba este espejo nocturno hace 2,400 años. Hoy la psicología lo llama monitoreo de metacognición y coherencia entre intención y acto.',
      fr: 'Zengzi utilisait ce miroir du soir il y a 2 400 ans. La psychologie y voit un suivi métacognitif qui comble l’écart entre intention et action.',
    },
    twoMinAction: {
      en: 'Pick just 1 of the three checks and write a 1-line honest note for tomorrow.',
      es: 'Elige 1 de los tres puntos y anota una línea honesta para mañana.',
      fr: 'Choisis 1 des trois points et note une ligne honnête pour demain.',
    },
    breathAnchorPair: ['Examine today with honesty…', '…practice tomorrow with peace.'],
    keywords: ['confucius', 'zengzi', 'evening', 'review', 'integrity', 'orthopraxy', 'metacognition'],
  },
  {
    id: 'psy-biases-3ps',
    branch: 'biases_sleep',
    moment: 'closing_rewiring',
    tradition: 'Psychology',
    title: { en: 'Spotlight Effect & Seligman’s 3 Ps', es: 'Efecto Foco y las 3 P de Seligman', fr: 'Effet Projecteur & les 3 P' },
    prompt: {
      en: 'After an awkward moment or setback, check: Permanence ("always?"), Pervasiveness ("ruins everything?"), Personalization ("100% me?").',
      es: 'Tras un tropiezo, revisa: Permanencia ("¿siempre?"), Globalidad ("¿arruina todo?"), Personalización ("¿100% culpa mía?").',
      fr: 'Après un faux pas, vérifie : Permanence (« toujours ? »), Généralisation (« tout gâché ? »), Personnalisation (« 100 % ma faute ? »).',
    },
    expandExplain: {
      en: 'The Spotlight Effect proves people notice far fewer of our minor slip-ups than our brain projects. Martin Seligman’s Explanatory Style research shows resilient minds treat setbacks as temporary, specific, and partly situational rather than permanent character verdicts.',
      es: 'El Efecto Foco muestra que los demás notan mucho menos de lo que temes. Seligman halló que las mentes resilientes acotan los tropiezos como temporales y específicos.',
      fr: 'L’Effet Projecteur montre que les autres remarquent bien moins nos accrocs. Seligman montre que la résilience limite les revers au temporaire et spécifique.',
    },
    twoMinAction: {
      en: 'Re-scope one setback from today into: "Today [specific thing] was rough, and tomorrow I can adjust [1 piece]."',
      es: 'Reencuadra un tropiezo de hoy en algo específico y temporal con 1 ajuste.',
      fr: 'Recadre un revers du jour en fait précis et temporaire avec 1 ajustement.',
    },
    keywords: ['spotlight effect', 'seligman', 'negativity bias', 'embarrassment', 'setback', 'resilience'],
  },
  {
    id: 'psy-cognitive-shuffling',
    branch: 'biases_sleep',
    moment: 'closing_rewiring',
    tradition: 'Psychology',
    title: { en: 'Night Cognitive Shuffling (Sleep Onset)', es: 'Barajado Cognitivo Nocturno', fr: 'Brassage Cognitif Nocturne' },
    prompt: {
      en: 'Brain still solving tomorrow’s problems in bed? Picture random unrelated neutral objects ("lantern… pine tree… sailboat… teacup…") slowly.',
      es: '¿La mente sigue resolviendo problemas en la cama? Visualiza objetos neutros sin relación ("farol… pino… velero… taza…") despacio.',
      fr: 'Le cerveau analyse encore au lit ? Visualise lentement des objets neutres sans lien (« lanterne… pin… voilier… tasse… »).',
    },
    expandExplain: {
      en: 'Cognitive scientist Luc Beaudoin designed Cognitive Shuffling to mimic the fragmented, non-logical micro-dreams of early Stage-1 sleep. Because logical problem-solving tells the brainstem "stay awake, there is work," random harmless imagery signals that it is safe to fall asleep.',
      es: 'Luc Beaudoin diseñó este método para imitar las micro-imágenes inconexas del inicio del sueño, indicando al cerebro que ya no hay problemas activos que vigilar.',
      fr: 'Luc Beaudoin a conçu cette technique pour imiter les images décousues de l’endormissement et signaler au cerveau qu’il peut lâcher prise.',
    },
    twoMinAction: {
      en: 'Pick a random word (e.g., S-T-I-L-L) and picture 3 harmless objects starting with each letter on slow exhales.',
      es: 'Elige una palabra al azar y visualiza 3 objetos neutros por cada letra al exhalar despacio.',
      fr: 'Choisis un mot au hasard et visualise 3 objets simples par lettre sur chaque expiration.',
    },
    keywords: ['sleep', 'insomnia', 'night', 'cognitive shuffling', 'bedtime', 'racing mind'],
  },
  {
    id: 'psy-sdt-nutrients',
    branch: 'flow_meaning',
    moment: 'closing_rewiring',
    tradition: 'Psychology',
    title: { en: 'Autonomy · Competence · Relatedness Check', es: 'Autonomía · Competencia · Vínculo', fr: 'Autonomie · Compétence · Lien' },
    prompt: {
      en: 'Feeling drained or cynical? Check which of the 3 basic psychological nutrients ran low today: Choice, Progress, or Honest Connection.',
      es: '¿Sin chispa? Revisa cuál de los 3 nutrientes faltó hoy: Autonomía (elección), Competencia (avance) o Vínculo humano.',
      fr: 'Épuisé ou cynique ? Vérifie quel nutriment manque : Autonomie, Compétence ou Connexion humaine.',
    },
    expandExplain: {
      en: 'Deci & Ryan’s Self-Determination Theory across decades of cross-cultural research shows burnout surges whenever life feels purely forced (low Autonomy), impossibly vague (low Competence), or isolated (low Relatedness). Restoring even one nutrient lifts energy noticeably.',
      es: 'La Teoría de la Autodeterminación (Deci y Ryan) muestra que el desgaste sube cuando falta elección, progreso claro o conexión.',
      fr: 'La Théorie de l’Autodétermination (Deci & Ryan) montre que l’épuisement monte quand manquent choix, progrès clair ou lien.',
    },
    twoMinAction: {
      en: 'Send a quick honest text to a friend, choose 1 task on your own terms, or log 1 small win.',
      es: 'Manda un mensaje sincero a alguien cercano, o anota 1 victoria pequeña de hoy.',
      fr: 'Envoie un message sincère à un proche ou note 1 petite réussite du jour.',
    },
    keywords: ['burnout', 'self-determination', 'autonomy', 'competence', 'relatedness', 'lonely', 'drain'],
  },
];

function notifyStillnessUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('pocket-stillness-updated'));
  }
}

export function loadParkedThoughts(): ParkedThought[] {
  try {
    const raw = localStorage.getItem(PARKED_THOUGHTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

function emitStillnessSyncDirty(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('pocket-live-sync-dirty', { detail: { slots: ['stillness-state'] } }));
  }
}

export function saveParkedThoughts(items: ParkedThought[], fromRemoteSync = false): void {
  try {
    localStorage.setItem(PARKED_THOUGHTS_KEY, JSON.stringify(items.slice(0, 120)));
    notifyStillnessUpdated();
    if (!fromRemoteSync) emitStillnessSyncDirty();
  } catch {}
}

export function addParkedThought(
  text: string,
  source: ParkedThought['source'] = 'stillness'
): ParkedThought | null {
  const clean = text.trim();
  if (!clean) return null;
  const item: ParkedThought = {
    id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `pt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    text: clean.slice(0, 240),
    source,
    createdAt: Date.now(),
    status: 'open',
  };
  const next = [item, ...loadParkedThoughts()];
  saveParkedThoughts(next);
  return item;
}

export function resolveParkedThought(id: string, status: ParkedThought['status']): ParkedThought[] {
  const all = loadParkedThoughts();
  const next = status === 'released'
    ? all.filter(i => i.id !== id)
    : all.map(i => (i.id === id ? { ...i, status } : i));
  saveParkedThoughts(next);
  return next;
}

export function loadHabitRewires(): HabitRewireItem[] {
  try {
    const raw = localStorage.getItem(HABIT_REWIRE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

export function saveHabitRewires(items: HabitRewireItem[], fromRemoteSync = false): void {
  try {
    localStorage.setItem(HABIT_REWIRE_KEY, JSON.stringify(items.slice(0, 80)));
    notifyStillnessUpdated();
    if (!fromRemoteSync) emitStillnessSyncDirty();
  } catch {}
}

export function upsertHabitRewire(item: Omit<HabitRewireItem, 'id' | 'votes' | 'createdAt'> & { id?: string }): HabitRewireItem[] {
  const list = loadHabitRewires();
  const now = Date.now();
  if (item.id) {
    const next = list.map(h => (h.id === item.id ? { ...h, ...item } : h));
    saveHabitRewires(next);
    return next;
  }
  const created: HabitRewireItem = {
    ...item,
    id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `hb-${now}`,
    votes: 0,
    createdAt: now,
  };
  const next = [created, ...list];
  saveHabitRewires(next);
  return next;
}

export function castHabitIdentityVote(id: string): HabitRewireItem[] {
  const now = Date.now();
  const next = loadHabitRewires().map(h =>
    h.id === id ? { ...h, votes: h.votes + 1, lastVotedAt: now } : h
  );
  saveHabitRewires(next);
  return next;
}

export function deleteHabitRewire(id: string): HabitRewireItem[] {
  const next = loadHabitRewires().filter(h => h.id !== id);
  saveHabitRewires(next);
  return next;
}

export function loadStillnessLog(): StillnessSessionLog[] {
  try {
    const raw = localStorage.getItem(STILLNESS_LOG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

export function recordStillnessSession(
  input: Omit<StillnessSessionLog, 'id' | 'date' | 'createdAt'> & { date?: string }
): StillnessSessionLog[] {
  const now = Date.now();
  const entry: StillnessSessionLog = {
    ...input,
    id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `st-${now}`,
    date: input.date || toLocalDateIso(),
    createdAt: now,
  };
  const next = [entry, ...loadStillnessLog()].slice(0, 365);
  try {
    localStorage.setItem(STILLNESS_LOG_KEY, JSON.stringify(next));
    notifyStillnessUpdated();
    emitStillnessSyncDirty();
  } catch {}
  return next;
}

export function getMountainClimbStats(logs = loadStillnessLog()): {
  totalSessions: number;
  hardClimbs: number;
  elevationMeters: number;
  totalMinutes: number;
} {
  let hardClimbs = 0;
  let elevationMeters = 0;
  let totalSec = 0;
  for (const l of logs) {
    totalSec += Math.max(0, l.durationSec || 0);
    if (l.wasHardClimb) {
      hardClimbs += 1;
      elevationMeters += 150; // Rainy / hard-day climb earns extra elevation
    } else {
      elevationMeters += 100;
    }
  }
  return {
    totalSessions: logs.length,
    hardClimbs,
    elevationMeters,
    totalMinutes: Math.round(totalSec / 60),
  };
}

export function searchPsychologyCards(query: string, limit = 8): PsychologyCard[] {
  const q = query.trim().toLowerCase();
  if (!q) return PSYCHOLOGY_CARDS.slice(0, limit);
  const terms = q.split(/\s+/).filter(Boolean);
  return PSYCHOLOGY_CARDS
    .map(card => {
      const hay = `${card.title.en} ${card.prompt.en} ${card.expandExplain.en} ${card.tradition} ${card.keywords.join(' ')}`.toLowerCase();
      let score = 0;
      for (const t of terms) {
        if (card.keywords.some(k => k.includes(t))) score += 4;
        if (card.title.en.toLowerCase().includes(t)) score += 3;
        if (hay.includes(t)) score += 1;
      }
      return { card, score };
    })
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(x => x.card);
}

export function buildWednesdayPsychologyCoachSnippet(query: string, lang: AppLang = 'en'): string | null {
  const hits = searchPsychologyCards(query, 1);
  if (!hits.length) return null;
  const c = hits[0];
  return [
    `**${pickLoc(c.title, lang)}** (${c.tradition})`,
    pickLoc(c.prompt, lang),
    `**Why It Works:** ${pickLoc(c.expandExplain, lang)}`,
    `**2-Min Next Step:** ${pickLoc(c.twoMinAction, lang)}`,
  ].join('\n');
}
