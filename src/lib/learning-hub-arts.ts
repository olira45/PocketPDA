import { isSoundFxSilencedByModality } from './sound-fx';
// ============================================================================
// POCKET PDA — LEARNING HUB: MUSIC CONSERVATORY & ART APPRECIATION DATA
// Target: src/lib/learning-hub-arts.ts
// 100% Offline Web Audio Synthesis + Stage-Tailored Vocal, Piano & Art Guides
// ============================================================================

import type { EducationStage } from './pda-db';

export type VocalPartId = 'soprano' | 'alto' | 'tenor' | 'baritone';

export interface VocalPartProfile {
  readonly id: VocalPartId;
  readonly name: string;
  readonly rangeLabel: string;
  readonly tessitura: string;
  readonly lowMidi: number;
  readonly highMidi: number;
  readonly warmupMidi: readonly number[];
  readonly postureTip: string;
  readonly breathingDrill: string;
  readonly repertoireExample: string;
}

export const VOCAL_PARTS: readonly VocalPartProfile[] = [
  {
    id: 'soprano',
    name: 'Soprano',
    rangeLabel: 'C4 (Middle C) – C6 (High C)',
    tessitura: 'G4 – G5',
    lowMidi: 60,
    highMidi: 84,
    warmupMidi: [67, 71, 74, 79, 74, 71, 67],
    postureTip: 'Keep your jaw relaxed and lift the soft palate gently on high vowels like "ah" and "oo" instead of pushing from the throat.',
    breathingDrill: 'Inhale silently for 4 counts expanding the lower ribs, then hiss steadily on "sss" for 12–16 counts without collapsing the chest.',
    repertoireExample: 'Melody lead in hymns, choral descants, classical art songs',
  },
  {
    id: 'alto',
    name: 'Alto',
    rangeLabel: 'F3 – F5',
    tessitura: 'A3 – D5',
    lowMidi: 53,
    highMidi: 77,
    warmupMidi: [60, 64, 67, 72, 67, 64, 60],
    postureTip: 'Blend chest resonance smoothly into head voice around A4–C5 using an even, unforced "nee-nay-nah" glide.',
    breathingDrill: 'Pulse 5 short "shh" breaths using your diaphragm, then sustain a warm hum on A3 for 10 seconds.',
    repertoireExample: 'Inner choral harmony, rich folk ballads, warm Gospel harmony',
  },
  {
    id: 'tenor',
    name: 'Tenor',
    rangeLabel: 'C3 – C5',
    tessitura: 'F3 – F4',
    lowMidi: 48,
    highMidi: 72,
    warmupMidi: [53, 57, 60, 65, 60, 57, 53],
    postureTip: 'Keep the larynx neutral and narrow the vowel slightly near E4–F4 (the passagio) so upper notes ring cleanly without strain.',
    breathingDrill: 'Lip-trill ("brrr") smoothly up and down a 5-note scale from C3 to G3, keeping airflow steady.',
    repertoireExample: 'Choral tenor line, solo lyric melody, barbershop & quartet lead',
  },
  {
    id: 'baritone',
    name: 'Baritone',
    rangeLabel: 'G2 – G4',
    tessitura: 'B2 – D4',
    lowMidi: 43,
    highMidi: 67,
    warmupMidi: [48, 52, 55, 60, 55, 52, 48],
    postureTip: 'Anchor your lower notes with forward mask resonance (feel a buzz behind the nose/lips) rather than pressing the chin down.',
    breathingDrill: 'Take a low 360-degree belly-rib breath and sing slow descending 5-note hums on "mmm" from G3 down to C3.',
    repertoireExample: 'Bass-baritone choral foundation, hymns, classical & spiritual solos',
  },
];

export interface PianoKeyDef {
  readonly midi: number;
  readonly note: string;
  readonly isBlack: boolean;
  readonly freqHz: number;
}

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function midiToLabel(midi: number): string {
  const octave = Math.floor(midi / 12) - 1;
  return `${NOTE_NAMES[midi % 12]}${octave}`;
}

export const PIANO_KEYS: readonly PianoKeyDef[] = Array.from({ length: 25 }, (_, idx) => {
  const midi = 48 + idx;
  const semitone = midi % 12;
  const isBlack = semitone === 1 || semitone === 3 || semitone === 6 || semitone === 8 || semitone === 10;
  return {
    midi,
    note: midiToLabel(midi),
    isBlack,
    freqHz: midiToFreq(midi),
  };
});

export interface PianoPattern {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly notes: readonly { midi: number; durationMs: number }[];
}

export const PIANO_PATTERNS: readonly PianoPattern[] = [
  {
    id: 'c-major-scale',
    title: 'C Major Scale (Do-Re-Mi)',
    description: 'All white keys from C4 to C5—essential finger independence & ear training.',
    notes: [
      { midi: 60, durationMs: 320 }, { midi: 62, durationMs: 320 }, { midi: 64, durationMs: 320 },
      { midi: 65, durationMs: 320 }, { midi: 67, durationMs: 320 }, { midi: 69, durationMs: 320 },
      { midi: 71, durationMs: 320 }, { midi: 72, durationMs: 520 },
    ],
  },
  {
    id: 'triads-1451',
    title: 'I – IV – V – I Chord Progression',
    description: 'C Major, F Major, G Major, C Major—the backbone of hymns, folk, and pop.',
    notes: [
      { midi: 48, durationMs: 420 }, { midi: 52, durationMs: 420 }, { midi: 55, durationMs: 420 },
      { midi: 53, durationMs: 420 }, { midi: 57, durationMs: 420 }, { midi: 60, durationMs: 420 },
      { midi: 55, durationMs: 420 }, { midi: 59, durationMs: 420 }, { midi: 62, durationMs: 420 },
      { midi: 60, durationMs: 650 },
    ],
  },
  {
    id: 'amazing-grace',
    title: 'Amazing Grace (Opening Phrase)',
    description: 'Pentatonic melody in F/C—great for matching pitch between piano and voice.',
    notes: [
      { midi: 60, durationMs: 380 }, { midi: 65, durationMs: 650 }, { midi: 69, durationMs: 260 },
      { midi: 65, durationMs: 260 }, { midi: 69, durationMs: 650 }, { midi: 67, durationMs: 380 },
      { midi: 65, durationMs: 650 }, { midi: 62, durationMs: 380 }, { midi: 60, durationMs: 750 },
    ],
  },
];

export type ArtMediumCategory =
  | 'painting'
  | 'sculpture_architecture'
  | 'sacred_manuscript'
  | 'photography_print'
  | 'folk_design';

export interface ArtMovementCard {
  readonly id: string;
  readonly category: ArtMediumCategory;
  readonly title: string;
  readonly era: string;
  readonly keyArtists: string;
  readonly paletteHex: readonly [string, string, string, string];
  readonly compositionFocus: string;
  readonly whatToNotice: string;
  readonly reflectionPrompt: string;
}

export const ART_APPRECIATION_CARDS: readonly ArtMovementCard[] = [
  {
    id: 'renaissance',
    category: 'painting',
    title: 'High Renaissance & Linear Perspective',
    era: 'c. 1490 – 1527',
    keyArtists: 'Leonardo da Vinci, Michelangelo, Raphael',
    paletteHex: ['#8B4513', '#D4AF37', '#2B4C7E', '#E8D8B9'],
    compositionFocus: 'Pyramid geometry, vanishing-point perspective, and soft sfumato shading.',
    whatToNotice: 'Follow the architectural lines or gaze directions—Renaissance masters pull your eye directly to the central figure.',
    reflectionPrompt: 'How does symmetry create a sense of calm order compared to diagonal action scenes?',
  },
  {
    id: 'baroque-chiaroscuro',
    category: 'painting',
    title: 'Baroque & Chiaroscuro Drama',
    era: 'c. 1600 – 1750',
    keyArtists: 'Rembrandt, Vermeer, Caravaggio',
    paletteHex: ['#1A1412', '#7C3A1D', '#E5B869', '#F4EAD5'],
    compositionFocus: 'Strong contrast between deep shadow and directional light (chiaroscuro).',
    whatToNotice: 'Notice how a single unseen window or candle lights only the face and hands while the background recedes into warm darkness.',
    reflectionPrompt: 'What story does the shadow tell that bright even lighting would hide?',
  },
  {
    id: 'impressionism',
    category: 'painting',
    title: 'Impressionism & Plein-Air Light',
    era: 'c. 1860 – 1890',
    keyArtists: 'Claude Monet, Edgar Degas, Mary Cassatt',
    paletteHex: ['#4A90E2', '#F5A623', '#7ED321', '#F8E71C'],
    compositionFocus: 'Broken visible brushstrokes and complementary color shadows rather than black outlines.',
    whatToNotice: 'Step back and squint: separate dabs of blue, violet, and yellow blend in your eye into shimmering water or sunlight.',
    reflectionPrompt: 'Why do Impressionist shadows look blue or purple instead of flat gray?',
  },
  {
    id: 'classical-gothic-arch',
    category: 'sculpture_architecture',
    title: 'Classical & Gothic Architecture',
    era: 'Antiquity – 1500s',
    keyArtists: 'Greek Orders (Doric, Ionic, Corinthian), Chartres Builders',
    paletteHex: ['#D6CFC2', '#9E9589', '#5A6B7C', '#C29B61'],
    compositionFocus: 'Load-bearing columns vs. pointed arches, flying buttresses, and vertical light.',
    whatToNotice: 'Pointed arches channel stone weight downward so walls can open up into tall stained-glass windows.',
    reflectionPrompt: 'How does the height and light of a building shape how people feel when they walk inside?',
  },
  {
    id: 'illuminated-manuscripts',
    category: 'sacred_manuscript',
    title: 'Illuminated Manuscripts & Calligraphy',
    era: 'c. 500 – 1500',
    keyArtists: 'Book of Kells Scribes, Lindisfarne Monastery',
    paletteHex: ['#1B3B6F', '#9B2226', '#D4AF37', '#F5EFE0'],
    compositionFocus: 'Historiated initial letters, knotwork borders, and gold-leaf illumination.',
    whatToNotice: 'Every page treats the written word itself as visual art—framing Scripture with geometric patience and natural pigments.',
    reflectionPrompt: 'How does hand-crafted lettering change the pace at which you read a passage?',
  },
  {
    id: 'photography-print',
    category: 'photography_print',
    title: 'Photography, Woodblock & Printmaking',
    era: '1800s – Modern',
    keyArtists: 'Hokusai, Ansel Adams, Dorothea Lange',
    paletteHex: ['#111827', '#4B5563', '#D1D5DB', '#1D4ED8'],
    compositionFocus: 'Rule of thirds, tonal Zone System (deep blacks to crisp whites), and negative space.',
    whatToNotice: 'Without color, monochrome prints rely on texture, horizon placement, and silhouette contrast to carry emotion.',
    reflectionPrompt: 'Where is the eye drawn first when color is removed from a photograph?',
  },
  {
    id: 'folk-and-craft',
    category: 'folk_design',
    title: 'Folk Art, Textiles & Everyday Craft',
    era: 'Timeless Global Traditions',
    keyArtists: 'Gee’s Bend Quilters, Traditional Ceramicists, Woodcarvers',
    paletteHex: ['#B91C1C', '#1E3A8A', '#F59E0B', '#F3F4F6'],
    compositionFocus: 'Rhythmic repetition, utilitarian beauty, and improvised geometric pattern.',
    whatToNotice: 'Everyday quilts, pottery, and carvings turn scraps and clay into enduring community stories.',
    reflectionPrompt: 'What makes a handmade object feel different from a factory-printed poster?',
  },
];

export function getArtsStageGuidance(stage: EducationStage, domain: 'music' | 'art'): string {
  if (domain === 'music') {
    switch (stage) {
      case 'kids':
        return 'Clap steady beats, sing simple echo songs, and explore high vs. low sounds on bright piano keys.';
      case 'elem_lower':
        return 'Keep a steady 4-beat pulse, match middle C–G with Do–Re–Mi, and tell fast vs. slow tempos.';
      case 'elementary':
        return 'Hear high vs. low notes, clap steady 4-beat rhythms, and match your voice to middle piano keys.';
      case 'middle_school':
        return 'Explore Soprano, Alto, Tenor, and Baritone ranges, read treble/bass clefs, and play major scales.';
      case 'high_school':
        return 'Practice breath support across vocal passaggi, build I–IV–V–I triads, and train interval ear recognition.';
      case 'undergraduate':
        return 'Analyze four-part SATB voice leading, harmonic progressions, and healthy resonance without throat tension.';
    }
  }
  switch (stage) {
    case 'kids':
      return 'Name bright colors, spot circles/squares/stars, and share what feels joyful in a picture.';
    case 'elem_lower':
      return 'Find mirror symmetry, warm vs. cool colors, and trace big shapes in stories and nature.';
    case 'elementary':
      return 'Spot warm vs. cool colors, big shapes, and tell what story a painting or sculpture shows.';
    case 'middle_school':
      return 'Identify focal points, foreground/background depth, and compare realism with Impressionist brushwork.';
    case 'high_school':
      return 'Analyze chiaroscuro lighting, linear perspective, and historical context across painting, architecture, and photography.';
    case 'undergraduate':
      return 'Critique formal composition, iconography, and medium constraints across Western, sacred, and folk traditions.';
  }
}

let sharedAudioCtx: AudioContext | null = null;
function ensureAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) sharedAudioCtx = new Ctx();
  if (sharedAudioCtx.state === 'suspended') void sharedAudioCtx.resume().catch(() => {});
  return sharedAudioCtx;
}

export function playPianoNote(midi: number, durationMs = 450): void {
  if (isSoundFxSilencedByModality()) return;
  const ctx = ensureAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const freq = midiToFreq(midi);
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const gain = ctx.createGain();
  osc1.type = 'triangle';
  osc1.frequency.setValueAtTime(freq, now);
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(freq * 2, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.22, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, now + durationMs / 1000);
  const overtoneGain = ctx.createGain();
  overtoneGain.gain.setValueAtTime(0.06, now);
  osc1.connect(gain);
  osc2.connect(overtoneGain);
  overtoneGain.connect(gain);
  gain.connect(ctx.destination);
  osc1.start(now);
  osc2.start(now);
  osc1.stop(now + durationMs / 1000 + 0.03);
  osc2.stop(now + durationMs / 1000 + 0.03);
}

export function playNoteSequence(
  notes: readonly { midi: number; durationMs: number }[],
  onActiveMidi?: (midi: number | null) => void,
): () => void {
  const timers: number[] = [];
  let offset = 0;
  notes.forEach((n) => {
    const t = window.setTimeout(() => {
      onActiveMidi?.(n.midi);
      playPianoNote(n.midi, n.durationMs);
    }, offset);
    timers.push(t);
    offset += n.durationMs;
  });
  const endTimer = window.setTimeout(() => onActiveMidi?.(null), offset + 80);
  timers.push(endTimer);
  return () => {
    timers.forEach((id) => window.clearTimeout(id));
    onActiveMidi?.(null);
  };
}
