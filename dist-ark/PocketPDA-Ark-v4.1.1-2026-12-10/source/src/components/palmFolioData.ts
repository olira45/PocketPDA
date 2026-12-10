// palmFolioData.ts
// Complete 3-Book, 9-Trial Mystery & Teaching Data (EN / ES / FR)

export const FOLIO_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export const PROGRESSIVE_RATCHET_START = 3;
export const PROGRESSIVE_RATCHET_STEP = 1;
export const TRIAL1_PLAINTEXT = 'SEEK LIGHT';

export function normalizeMod26(value: number): number {
  return ((value % 26) + 26) % 26;
}

export function encodeProgressiveRatchet(
  plain: string,
  startShift = PROGRESSIVE_RATCHET_START,
  step = PROGRESSIVE_RATCHET_STEP
): string {
  let letterPos = 0;
  return plain
    .toUpperCase()
    .split('')
    .map(ch => {
      const idx = FOLIO_ALPHABET.indexOf(ch);
      if (idx === -1) return ch;
      const shift = normalizeMod26(startShift + letterPos * step);
      letterPos += 1;
      return FOLIO_ALPHABET[normalizeMod26(idx + shift)];
    })
    .join('');
}

export function decodeProgressiveRatchet(
  cipher: string,
  startShift = PROGRESSIVE_RATCHET_START,
  step = PROGRESSIVE_RATCHET_STEP
): string {
  let letterPos = 0;
  return cipher
    .toUpperCase()
    .split('')
    .map(ch => {
      const idx = FOLIO_ALPHABET.indexOf(ch);
      if (idx === -1) return ch;
      const shift = normalizeMod26(startShift + letterPos * step);
      letterPos += 1;
      return FOLIO_ALPHABET[normalizeMod26(idx - shift)];
    })
    .join('');
}

export const TRIAL1_CIPHERTEXT = encodeProgressiveRatchet(TRIAL1_PLAINTEXT);

export const TRIAL_INSCRIPTION_SLOTS: Partial<Record<number, number[]>> = {
  1: [4, 5],
  2: [5, 6],
  3: [3],
  4: [4],
  6: [5],
  9: [5],
};

export const ALL_MORSE_LETTERS = FOLIO_ALPHABET.split('');

export type FolioLang = 'en' | 'es' | 'fr';

export type SymbolId =
  | 'lantern'
  | 'anchor'
  | 'hourglass'
  | 'scale'
  | 'compass'
  | 'olive';

export type TrialToolId =
  | 'cipher_wheel'
  | 'dual_lens'
  | 'morse_lamp_key'
  | 'polybius_grid'
  | 'balance_scale'
  | 'radio_morse'
  | 'cryptex_rings'
  | 'cardan_grille'
  | 'triptych_desk';

export interface LocalizedText {
  en: string;
  es: string;
  fr: string;
}

export interface CoreSymbol {
  id: SymbolId;
  /** Language-independent Latin mark etched into the journal margins */
  latinMark: 'L' | 'A' | 'T' | 'I' | 'V' | 'P';
  latinWord: string;
  introducedInTrial: number;
  name: LocalizedText;
  meaning: LocalizedText;
  loreNote: LocalizedText;
}

export interface TrialStepHint {
  skillTitle: LocalizedText;
  step1TeachSkill: LocalizedText;
  step2SpotPattern: LocalizedText;
  step3GuidedMove: LocalizedText;
}

export interface FolioTrial {
  id: number;
  book: 1 | 2 | 3;
  trialInBook: 1 | 2 | 3;
  tool: TrialToolId;
  title: LocalizedText;
  subtitle: LocalizedText;
  archivistNote: LocalizedText;
  /** Which symbol (if any) is formally entered into the Compendium upon victory */
  teachesSymbol?: SymbolId;
  /** Which Morse letters are unlocked in the Compendium upon victory */
  unlocksMorseLetters?: string[];
  hints: TrialStepHint;
  completionInsight: LocalizedText;
}

export interface FolioBook {
  id: 1 | 2 | 3;
  roman: 'I' | 'II' | 'III';
  title: LocalizedText;
  rank: LocalizedText;
  philosophicalCore: LocalizedText;
  accentHex: string;
}

export const CORE_SYMBOLS: Record<SymbolId, CoreSymbol> = {
  lantern: {
    id: 'lantern',
    latinMark: 'L',
    latinWord: 'LUX',
    introducedInTrial: 1,
    name: { en: 'The Lantern', es: 'La Linterna', fr: 'La Lanterne' },
    meaning: {
      en: 'Honest Inquiry — Seeking truth without flattery or self-deception',
      es: 'Indagación Honesta — Buscar la verdad sin engaño propio',
      fr: 'Quête Honnête — Chercher la vérité sans illusion',
    },
    loreNote: {
      en: 'Marked with "L" (Lux — Light). Diogenes carried a lamp at noon searching for an honest soul.',
      es: 'Marcada con "L" (Lux — Luz). Diógenes llevaba una lámpara al mediodía buscando un alma honesta.',
      fr: 'Marquée « L » (Lux — Lumière). Diogène portait une lampe en plein midi pour chercher un être juste.',
    },
  },
  anchor: {
    id: 'anchor',
    latinMark: 'A',
    latinWord: 'ANCORA',
    introducedInTrial: 2,
    name: { en: 'The Anchor', es: 'El Ancla', fr: "L'Ancre" },
    meaning: {
      en: 'Unshakeable Hope — Holding fast when surface storms rage',
      es: 'Esperanza Inquebrantable — Resistir cuando ruge la tormenta',
      fr: 'Espérance Ferme — Tenir bon quand la surface se déchaîne',
    },
    loreNote: {
      en: 'Marked with "A" (Ancora — Anchor). Early peacemakers carved anchors in stone tunnels as a sign of steady hope.',
      es: 'Marcada con "A" (Ancora — Ancla). Antiguos pacificadores tallaban anclas en piedra como signo de firme esperanza.',
      fr: 'Marquée « A » (Ancora — Ancre). Les anciens artisans de paix gravaient des ancres comme signe d’espérance.',
    },
  },
  hourglass: {
    id: 'hourglass',
    latinMark: 'T',
    latinWord: 'TEMPUS',
    introducedInTrial: 3,
    name: { en: 'The Hourglass', es: 'El Reloj de Arena', fr: 'Le Sablier' },
    meaning: {
      en: 'Brief Mortal Time — Each passing second is entrusted, not owned',
      es: 'Tiempo Breve — Cada segundo es un don confiado, no una posesión',
      fr: 'Temps Éphémère — Chaque instant est confié, jamais possédé',
    },
    loreNote: {
      en: 'Marked with "T" (Tempus — Time). Reminds scholars to spend fleeting hours on what endures.',
      es: 'Marcada con "T" (Tempus — Tiempo). Recuerda invertir las horas fugaces en lo que perdura.',
      fr: 'Marquée « T » (Tempus — Temps). Rappelle de consacrer nos heures brèves à ce qui demeure.',
    },
  },
  scale: {
    id: 'scale',
    latinMark: 'I',
    latinWord: 'IUSTITIA',
    introducedInTrial: 4,
    name: { en: 'The Balance Scale', es: 'La Balanza', fr: 'La Balance' },
    meaning: {
      en: 'Fair Measure — Weighing others with the mercy we ask for ourselves',
      es: 'Medida Justa — Juzgar con la misma misericordia que pedimos',
      fr: 'Juste Mesure — Peser autrui avec la clémence espérée pour soi',
    },
    loreNote: {
      en: 'Marked with "I" (Iustitia — Justice). Truth refuses crooked weights.',
      es: 'Marcada con "I" (Iustitia — Justicia). La verdad rechaza las pesas falsas.',
      fr: 'Marquée « I » (Iustitia — Justice). La vérité rejette les faux poids.',
    },
  },
  compass: {
    id: 'compass',
    latinMark: 'V',
    latinWord: 'VIA',
    introducedInTrial: 5,
    name: { en: 'The Compass', es: 'La Brújula', fr: 'La Boussole' },
    meaning: {
      en: 'Moral Direction — Choosing the right path over the easy shortcut',
      es: 'Dirección Moral — Elegir el camino recto sobre el atajo fácil',
      fr: 'Direction Morale — Choisir le droit chemin plutôt que la facilité',
    },
    loreNote: {
      en: 'Marked with "V" (Via — The Way). Speed without true North only carries you farther off course.',
      es: 'Marcada con "V" (Via — El Camino). La velocidad sin norte solo te aleja más del destino.',
      fr: 'Marquée « V » (Via — La Voie). La vitesse sans cap véritable éloigne du but.',
    },
  },
  olive: {
    id: 'olive',
    latinMark: 'P',
    latinWord: 'PAX',
    introducedInTrial: 6,
    name: { en: 'The Olive Branch', es: 'La Rama de Olivo', fr: "Le Rameau d'Olivier" },
    meaning: {
      en: 'Active Peace — Healing division through humble, courageous service',
      es: 'Paz Activa — Sanar divisiones con servicio humilde y valiente',
      fr: 'Paix Active — Réparer les fractures par un service humble et courageux',
    },
    loreNote: {
      en: 'Marked with "P" (Pax — Peace). Wisdom is never meant for hoarding; its fruit is peace.',
      es: 'Marcada con "P" (Pax — Paz). La sabiduría no es para acaparar; su fruto es la paz.',
      fr: 'Marquée « P » (Pax — Paix). La sagesse ne se thésaurise pas ; son fruit est la paix.',
    },
  },
};

export const FOLIO_BOOKS: FolioBook[] = [
  {
    id: 1,
    roman: 'I',
    title: {
      en: 'The Folio of Sight',
      es: 'El Folio de la Vista',
      fr: 'Le Folio du Regard',
    },
    rank: { en: 'Apprentice', es: 'Aprendiz', fr: 'Apprenti' },
    philosophicalCore: {
      en: 'Waking from autopilot, questioning surface illusions, and admitting what we still need to learn.',
      es: 'Despertar del piloto automático, cuestionar las apariencias y reconocer lo que aún debemos aprender.',
      fr: 'Sortir du pilotage automatique, questionner les illusions de surface et reconnaître ce qu’il nous reste à apprendre.',
    },
    accentHex: '#b45309',
  },
  {
    id: 2,
    roman: 'II',
    title: {
      en: 'The Folio of Weight',
      es: 'El Folio del Peso',
      fr: 'Le Folio du Poids',
    },
    rank: { en: 'Journeyman', es: 'Oficial', fr: 'Compagnon' },
    philosophicalCore: {
      en: 'Self-mastery, daily habits, and seeing how our choices carry real weight for other people.',
      es: 'Dominio propio, hábitos diarios y comprender que nuestras decisiones pesan en la vida de los demás.',
      fr: 'Maîtrise de soi, habitudes et conscience que nos choix pèsent réellement sur la vie d’autrui.',
    },
    accentHex: '#0f766e',
  },
  {
    id: 3,
    roman: 'III',
    title: {
      en: 'The Folio of Purpose',
      es: 'El Folio del Propósito',
      fr: 'Le Folio du Dessein',
    },
    rank: { en: 'Master', es: 'Maestro', fr: 'Maître' },
    philosophicalCore: {
      en: 'Life’s deepest meaning is never hoarding clever secrets—it is stewarding truth through love, peace, and service.',
      es: 'El sentido profundo de la vida no es acaparar secretos, sino servir la verdad con amor, paz y entrega.',
      fr: 'Le sens profond de la vie n’est jamais de thésauriser des secrets, mais de servir la vérité par l’amour et la paix.',
    },
    accentHex: '#6d28d9',
  },
];

export const FOLIO_TRIALS: FolioTrial[] = [
  {
    id: 1,
    book: 1,
    trialInBook: 1,
    tool: 'cipher_wheel',
    title: {
      en: 'Trial I · The Brass Cipher Wheel',
      es: 'Prueba I · La Rueda de Latón',
      fr: 'Épreuve I · La Roue de Laiton',
    },
    subtitle: {
      en: 'Shifting Perspectives',
      es: 'Cambiar de Perspectiva',
      fr: 'Changer de Perspective',
    },
    archivistNote: {
      en: 'Journal Margin: "A fixed habit is easily cracked—this brass gear ratchets forward +1 notch after every single letter. Begin at notch -3 for letter #1, then -4, -5, -6... Note the Lantern (L) in the corner." Ciphertext: VIJQ SQPRE.',
      es: 'Margen del Diario: «Un giro fijo se descifra demasiado fácil—este engranaje avanza +1 muesca tras cada letra. Empieza en -3 para la letra #1, luego -4, -5, -6... Recuerda la Linterna (L)». Cifrado clásico (inglés): VIJQ SQPRE.',
      fr: 'Marge du Journal : « Un décalage fixe cède trop vite—ce cliquet avance de +1 cran après chaque lettre. Commencez à -3 pour la 1re lettre, puis -4, -5, -6... Retenez la Lanterne (L). » Texte chiffré (anglais classique) : VIJQ SQPRE.',
    },
    teachesSymbol: 'lantern',
    hints: {
      skillTitle: {
        en: 'How a Progressive Ratchet Cipher Works',
        es: 'Cómo Funciona el Trinquete Progresivo',
        fr: 'Comment Fonctionne le Cliquet Progressif',
      },
      step1TeachSkill: {
        en: 'Unlike a flat Caesar shift where every letter uses the same offset, a Progressive Ratchet increases the shift by +1 after each letter: letter #1 uses -3, letter #2 uses -4, letter #3 uses -5, and so on (spaces do not advance the gear). Because the gear keeps moving, repeated plain letters never produce the same cipher letter.',
        es: 'A diferencia del César fijo, el Trinquete Progresivo suma +1 tras cada letra: la letra #1 usa -3, la #2 usa -4, la #3 usa -5 y así sucesivamente (los espacios no mueven el engranaje). Así, letras repetidas nunca dan la misma letra cifrada.',
        fr: 'Contrairement au chiffre de César fixe, le Cliquet Progressif ajoute +1 après chaque lettre : la 1re lettre utilise -3, la 2e -4, la 3e -5, etc. (les espaces ne font pas tourner le cliquet). Deux lettres identiques ne donnent donc plus le même chiffre.',
      },
      step2SpotPattern: {
        en: 'Look at letters #2 (I at -4) and #3 (J at -5) in VIJQ: I shifted back 4 lands on E, and J shifted back 5 ALSO lands on E! Meanwhile letter #1 (V at -3) lands on S.',
        es: 'Mira las letras #2 (I con -4) y #3 (J con -5) en VIJQ: retroceder 4 desde I da E, y retroceder 5 desde J también da E. La letra #1 (V con -3) da S.',
        fr: 'Observez les lettres #2 (I à -4) et #3 (J à -5) dans VIJQ : reculer I de 4 donne E, et reculer J de 5 donne aussi E ! La 1re lettre (V à -3) donne S.',
      },
      step3GuidedMove: {
        en: 'Decode each notched letter one by one: #1 V(-3)=S, #2 I(-4)=E, #3 J(-5)=E, #4 Q(-6)=K, then #5 S(-7)=L, #6 Q(-8)=I, #7 P(-9)=G, #8 R(-10)=H, #9 E(-11)=T — revealing the classical watchword: SEEK LIGHT.',
        es: 'Descifra letra por letra: #1 V(-3)=S, #2 I(-4)=E, #3 J(-5)=E, #4 Q(-6)=K; luego #5 S(-7)=L, #6 Q(-8)=I, #7 P(-9)=G, #8 R(-10)=H, #9 E(-11)=T — revelando la consigna clásica: SEEK LIGHT.',
        fr: 'Décodez lettre par lettre : #1 V(-3)=S, #2 I(-4)=E, #3 J(-5)=E, #4 Q(-6)=K, puis #5 S(-7)=L, #6 Q(-8)=I, #7 P(-9)=G, #8 R(-10)=H, #9 E(-11)=T — la devise classique : SEEK LIGHT.',
      },
    },
    completionInsight: {
      en: 'Plato’s Cave begins with a simple turn of the neck: confusion often clears the moment we gain the humility to shift our viewpoint.',
      es: 'La caverna de Platón empieza al girar el cuello: la confusión suele aclararse cuando tenemos la humildad de cambiar de ángulo.',
      fr: 'La caverne de Platon commence en tournant la tête : la confusion se dissipe dès qu’on accepte de changer d’angle.',
    },
  },
  {
    id: 2,
    book: 1,
    trialInBook: 2,
    tool: 'dual_lens',
    title: {
      en: 'Trial II · The Dual-Filter Field Glass',
      es: 'Prueba II · Lente de Doble Filtro',
      fr: 'Épreuve II · Loupe à Double Filtre',
    },
    subtitle: {
      en: 'What Hides in Plain Sight',
      es: 'Lo Oculto a Plena Vista',
      fr: 'Caché à la Vue de Tous',
    },
    archivistNote: {
      en: 'Journal Margin: "Loud red ink dazzles the hasty eye; quiet wisdom waits in invisible ink." Slide the lens across the folio using both filters to recover the 2-word motto.',
      es: 'Margen del Diario: «La tinta roja ruidosa distrae al impaciente; la sabiduría serena espera en tinta invisible». Desliza ambos filtros para recuperar el lema de 2 palabras.',
      fr: 'Marge du Journal : « L’encre rouge bruyante aveugle les pressés ; la sagesse veille en encre invisible. » Utilisez les deux filtres pour trouver la devise en 2 mots.',
    },
    teachesSymbol: 'anchor',
    hints: {
      skillTitle: {
        en: 'Optical Filtering & UV Ink',
        es: 'Filtrado Óptico y Tinta UV',
        fr: 'Filtrage Optique et Encre UV',
      },
      step1TeachSkill: {
        en: 'Red acetate lenses absorb matching red wavelengths, making red scribble camouflage vanish so dark ink beneath becomes clear. Ultraviolet light excites hidden fluorescent ink.',
        es: 'El acetato rojo oculta los garabatos rojos para revelar la tinta oscura debajo. La luz UV hace brillar tinta fluorescente invisible.',
        fr: 'L’acétate rouge efface le bruit rouge pour révéler l’encre sombre dessous. La lampe UV illumine l’encre invisible.',
      },
      step2SpotPattern: {
        en: 'Sweep the upper-left red tangle with Red Acetate first, then toggle to UV Lantern and sweep the lower-right margin.',
        es: 'Explora primero la maraña superior izquierda con Acetato Rojo; luego cambia a Linterna UV en el margen inferior derecho.',
        fr: 'Balayez d’abord le haut gauche avec le Filtre Rouge, puis passez en Lampe UV en bas à droite.',
      },
      step3GuidedMove: {
        en: 'Red Acetate uncovers "TRUTH" and UV Lantern uncovers "SHINES" beside the Anchor (A). Enter TRUTH SHINES.',
        es: 'El Acetato Rojo revela «TRUTH» y la Luz UV revela «SHINES» junto al Ancla (A). Introduce TRUTH SHINES.',
        fr: 'Le Filtre Rouge révèle « TRUTH » et l’UV révèle « SHINES » près de l’Ancre (A). Saisissez TRUTH SHINES.',
      },
    },
    completionInsight: {
      en: 'Modern life floods our eyes with loud red static. Wisdom trains attention to filter out panic so steady truth can shine.',
      es: 'La vida diaria nos inunda de ruido visual. La sabiduría entrena la atención para filtrar el pánico y ver lo verdadero.',
      fr: 'Nos vies sont saturées de bruit. La sagesse exerce le regard à filtrer l’agitation pour laisser paraître la vérité.',
    },
  },
  {
    id: 3,
    book: 1,
    trialInBook: 3,
    tool: 'morse_lamp_key',
    title: {
      en: 'Trial III · Shutter Lamp & Brass Key',
      es: 'Prueba III · Lámpara y Telégrafo',
      fr: 'Épreuve III · Lampe et Manipulateur',
    },
    subtitle: {
      en: 'Morse Code Foundations',
      es: 'Fundamentos del Código Morse',
      fr: 'Bases du Code Morse',
    },
    archivistNote: {
      en: 'Journal Margin: "Samuel Morse gave the shortest signals to the most common letters: E (·) and T (—)." Decode the 3-letter incoming flash, then tap back the 4-letter watchword beside the Hourglass (T): TIME.',
      es: 'Margen del Diario: «Morse dio los pulsos más breves a las letras más comunes: E (·) y T (—)». Descifra el destello de 3 letras y responde pulsando la palabra de 4 letras junto al Reloj de Arena (T): TIME.',
      fr: 'Marge du Journal : « Morse donna les signaux les plus courts aux lettres fréquentes : E (·) et T (—). » Décodez le signal de 3 lettres puis frappez le mot de 4 lettres près du Sablier (T) : TIME.',
    },
    teachesSymbol: 'hourglass',
    unlocksMorseLetters: ['E', 'T', 'I', 'A', 'N', 'M', 'S', 'O'],
    hints: {
      skillTitle: {
        en: 'Learning Morse by Rhythm Families',
        es: 'Aprender Morse por Familias Rítmicas',
        fr: 'Apprendre le Morse par Rythmes',
      },
      step1TeachSkill: {
        en: 'Never memorize Morse as a dry chart. Group by rhythm: 1-unit roots E (·), T (—); 2-unit pairs I (··), M (——), A (·—), N (—·); and S (···).',
        es: 'No memorices tablas secas. Agrupa por ritmo: raíces E (·), T (—); pares I (··), M (——), A (·—), N (—·); y S (···).',
        fr: 'Apprenez par rythme : racines E (·), T (—) ; paires I (··), M (——), A (·—), N (—·) ; et S (···).',
      },
      step2SpotPattern: {
        en: 'Watch the lamp carefully: three quick dots (···), pause, one quick dot (·), pause, one quick dot (·). That spells SEE.',
        es: 'Observa la lámpara: tres puntos rápidos (···), pausa, un punto (·), un punto (·). Eso forma SEE.',
        fr: 'Observez la lampe : trois points (···), puis un point (·), puis un point (·). Cela forme SEE.',
      },
      step3GuidedMove: {
        en: 'First type SEE in the decoder box. Then tap TIME on the key: T (—), I (··), M (——), E (·). You can use either the Brass Key or the Dit/Dah paddles.',
        es: 'Primero escribe SEE en el decodificador. Luego pulsa TIME: T (—), I (··), M (——), E (·).',
        fr: 'Saisissez d’abord SEE. Puis frappez TIME : T (—), I (··), M (——), E (·).',
      },
    },
    completionInsight: {
      en: 'Even light flickers across dark waters in simple rhythms. Like the Hourglass, every beat of time carries meaning when we pay attention.',
      es: 'Incluso la luz cruza aguas oscuras en ritmos simples. Como el Reloj de Arena, cada instante tiene sentido cuando prestamos atención.',
      fr: 'La lumière traverse la nuit par rythmes simples. Comme le Sablier, chaque battement du temps compte quand on y veille.',
    },
  },
  {
    id: 4,
    book: 2,
    trialInBook: 1,
    tool: 'polybius_grid',
    title: {
      en: 'Trial IV · The Knock-Grid Compass',
      es: 'Prueba IV · La Rejilla de Golpes',
      fr: 'Épreuve IV · La Grille des Coups',
    },
    subtitle: {
      en: 'Voices Through the Wall',
      es: 'Voces a Través del Muro',
      fr: 'Des Voix à Travers le Mur',
    },
    archivistNote: {
      en: 'Journal Margin: "Prisoners of conscience tapped messages through stone walls using two bursts of knocks: Row first, Column second." Listen to the 4 knock-pairs and align the Scale (I) grid.',
      es: 'Margen del Diario: «Prisioneros de conciencia enviaban mensajes por muros de piedra golpeando Fila primero y Columna después». Escucha los 4 pares y alinea la rejilla de la Balanza (I).',
      fr: 'Marge du Journal : « Des prisonniers communiquaient à travers la pierre par paires de coups : Ligne puis Colonne. » Écoutez les 4 paires sur la grille de la Balance (I).',
    },
    teachesSymbol: 'scale',
    hints: {
      skillTitle: {
        en: 'The 5×5 Polybius Tap Code',
        es: 'El Código Tap de Polibio 5×5',
        fr: 'Le Code Carré de Polybe 5×5',
      },
      step1TeachSkill: {
        en: 'A 5×5 stone grid puts 25 letters (combining I/J) into 5 rows and 5 columns. Each letter is sent as (Row knocks), pause, (Column knocks).',
        es: 'Una rejilla 5×5 ordena el alfabeto (I/J juntos) en 5 filas y 5 columnas. Cada letra se envía como (golpes de Fila), pausa, (golpes de Columna).',
        fr: 'Une grille 5×5 range l’alphabet (I/J réunis) en 5 lignes et 5 colonnes : (coups de Ligne), pause, (coups de Colonne).',
      },
      step2SpotPattern: {
        en: 'Tap each Signal button (1 to 4) individually so you only count two numbers at a time. Notice Signal 1 is (1 tap, 3 taps).',
        es: 'Pulsa cada Señal (1 al 4) por separado para contar solo dos números cada vez. La Señal 1 es (1 golpe, 3 golpes).',
        fr: 'Écoutez chaque Signal (1 à 4) séparément. Le Signal 1 fait (1 coup, 3 coups).',
      },
      step3GuidedMove: {
        en: 'Row 1, Col 3 lands on C. The four pairs are (1,3)=C, (1,1)=A, (4,2)=R, (1,5)=E — spelling CARE.',
        es: 'Fila 1, Col 3 cae en C. Los cuatro pares son (1,3)=C, (1,1)=A, (4,2)=R, (1,5)=E — formando CARE.',
        fr: 'Ligne 1, Col 3 donne C. Les quatre paires sont (1,3)=C, (1,1)=A, (4,2)=R, (1,5)=E — formant CARE.',
      },
    },
    completionInsight: {
      en: 'Even separated by stone walls, human dignity endures through care. Fair measure remembers the unseen neighbor on the other side of the wall.',
      es: 'Incluso tras muros de piedra, la dignidad humana perdura mediante el cuidado mutuo. La justicia recuerda al prójimo invisible.',
      fr: 'Même derrière la pierre, la dignité demeure par le soin mutuel. La juste mesure n’oublie jamais le voisin invisible.',
    },
  },
  {
    id: 5,
    book: 2,
    trialInBook: 2,
    tool: 'balance_scale',
    title: {
      en: "Trial V · The Philosopher's Scale",
      es: 'Prueba V · La Balanza del Filósofo',
      fr: 'Épreuve V · La Balance du Philosophe',
    },
    subtitle: {
      en: 'Symbolism & Moral Equilibrium',
      es: 'Simbolismo y Equilibrio Moral',
      fr: 'Symbolisme et Juste Milieu',
    },
    archivistNote: {
      en: 'Journal Margin: "Aristotle taught that virtue lives between reckless excess and cowardly neglect—and vice can never balance vice." Level the brass beam across two tests to earn the Compass (V).',
      es: 'Margen del Diario: «Aristóteles enseñó que la virtud habita entre el exceso y la apatía—y un vicio jamás equilibra a otro vicio». Nivela la balanza en dos pruebas para ganar la Brújula (V).',
      fr: 'Marge du Journal : « Aristote enseignait que la vertu se tient entre excès et négligence—et qu’un vice ne compense jamais un vice. » Équilibrez la balance pour obtenir la Boussole (V).',
    },
    teachesSymbol: 'compass',
    hints: {
      skillTitle: {
        en: 'The Classical Golden Mean',
        es: 'El Justo Medio Clásico',
        fr: 'Le Juste Milieu Classique',
      },
      step1TeachSkill: {
        en: 'No letters here—only symbolic weights. Red-trimmed medallions (Pride, Fury) are false extremes: placing a vice triggers imbalance even if its number matches.',
        es: 'Sin letras aquí—solo pesos simbólicos. Los medallones rojos (Orgullo, Furia) son falsos extremos y desequilibran la balanza.',
        fr: 'Aucune lettre ici : des poids symboliques. Les médaillons rouges (Orgueil, Fureur) sont des faux-semblants qui faussent la balance.',
      },
      step2SpotPattern: {
        en: 'Add the Left Pan total carefully, then choose pure virtue medallions (gold/teal) whose notches sum to that exact weight.',
        es: 'Suma el peso del plato izquierdo y elige solo medallones de virtud (dorados/turquesa) que igualen ese total.',
        fr: 'Additionnez le plateau de gauche, puis choisissez uniquement des vertus (or/turquoise) atteignant exactement ce total.',
      },
      step3GuidedMove: {
        en: 'For Round 1 (Total 8), pair Anchor (3) + Olive Branch (5). For Round 2 (Total 7), pair Lantern (2) + Olive Branch (5).',
        es: 'En la Ronda 1 (Total 8), une Ancla (3) + Olivo (5). En la Ronda 2 (Total 7), une Linterna (2) + Olivo (5).',
        fr: 'Manche 1 (Total 8) : Ancre (3) + Olivier (5). Manche 2 (Total 7) : Lanterne (2) + Olivier (5).',
      },
    },
    completionInsight: {
      en: 'True character never answers cruelty with cruelty or laziness with panic. Like a Compass needle, virtue steadies the storm.',
      es: 'El buen carácter nunca responde a la crueldad con crueldad. Como la Brújula, la virtud orienta en medio de la tormenta.',
      fr: 'La droiture ne répond jamais à la dureté par la vengeance. Comme la Boussole, la vertu garde le cap.',
    },
  },
  {
    id: 6,
    book: 2,
    trialInBook: 3,
    tool: 'radio_morse',
    title: {
      en: 'Trial VI · Field Radio & Live Key',
      es: 'Prueba VI · Radio de Campo y Morse',
      fr: 'Épreuve VI · Radio de Terrain et Morse',
    },
    subtitle: {
      en: 'Signal Through the Static',
      es: 'Señal Entre la Estática',
      fr: 'Signal dans la Fréquence',
    },
    archivistNote: {
      en: 'Journal Margin: "Sweep the dial gently until the static clears around 104.2 MHz. Decode the 5-letter broadcast, then tap back HOPE to claim the Olive Branch (P)."',
      es: 'Margen del Diario: «Gira el dial hasta que la estática ceda cerca de 104.2 MHz. Descifra la transmisión de 5 letras y responde pulsando HOPE para recibir la Rama de Olivo (P)».',
      fr: 'Marge du Journal : « Balayez le cadran jusqu’à 104.2 MHz. Décodez le message de 5 lettres puis frappez HOPE pour obtenir le Rameau d’Olivier (P). »',
    },
    teachesSymbol: 'olive',
    unlocksMorseLetters: ['H', 'O', 'P', 'C'],
    hints: {
      skillTitle: {
        en: 'Carrier Tuning & Operator Cadence',
        es: 'Sintonía de Portadora y Cadencia',
        fr: 'Accord Radio et Cadence Morse',
      },
      step1TeachSkill: {
        en: 'Use Learner Speed while decoding longer letters like P (·——·) and C (—·—·). Watch the signal-strength meter climb as you near 104.2 MHz.',
        es: 'Usa Velocidad Aprendiz para letras largas como P (·——·) y C (—·—·). Mira subir el medidor al acercarte a 104.2 MHz.',
        fr: 'Utilisez le mode Apprenti pour les lettres longues P (·——·) et C (—·—·). Surveillez l’indicateur près de 104.2 MHz.',
      },
      step2SpotPattern: {
        en: 'Locked on 104.2 MHz, the broadcast repeats: ·——· (P), · (E), ·— (A), —·—· (C), · (E).',
        es: 'En 104.2 MHz la señal repite: ·——· (P), · (E), ·— (A), —·—· (C), · (E).',
        fr: 'Sur 104.2 MHz, le signal répète : ·——· (P), · (E), ·— (A), —·—· (C), · (E).',
      },
      step3GuidedMove: {
        en: 'Enter PEACE in the receiver, then tap HOPE on the Morse key: H (····), O (———), P (·——·), E (·).',
        es: 'Escribe PEACE en el receptor y luego pulsa HOPE en la llave Morse: H (····), O (———), P (·——·), E (·).',
        fr: 'Saisissez PEACE puis frappez HOPE sur le manipulateur : H (····), O (———), P (·——·), E (·).',
      },
    },
    completionInsight: {
      en: 'Courageous voices rarely shout—they keep transmitting peace through static until someone tunes in and answers back.',
      es: 'Las voces valientes rara vez gritan; siguen transmitiendo paz entre el ruido hasta que alguien sintoniza y responde.',
      fr: 'Les voix courageuses crient rarement ; elles émettent la paix dans le brouillard jusqu’à ce qu’on leur réponde.',
    },
  },
  {
    id: 7,
    book: 3,
    trialInBook: 1,
    tool: 'cryptex_rings',
    title: {
      en: 'Trial VII · The Five-Ring Cryptex',
      es: 'Prueba VII · El Criptex de Cinco Anillos',
      fr: 'Épreuve VII · Le Cryptex à Cinq Anneaux',
    },
    subtitle: {
      en: 'Memory Is the Key',
      es: 'La Memoria es la Llave',
      fr: 'La Mémoire est la Clé',
    },
    archivistNote: {
      en: 'Journal Margin: "The training labels are gone. Translate the 5 unlabeled symbols carved on the barrel into their Latin marks to align the rings—then select the 6th Seal on the brass cap."',
      es: 'Margen del Diario: «Las etiquetas desaparecieron. Traduce los 5 símbolos sin nombre a sus iniciales latinas para alinear los anillos—y elige el 6.º Sello en la tapa».',
      fr: 'Marge du Journal : « Plus d’étiquettes. Traduisez les 5 symboles muets en initiales latines sur les anneaux, puis placez le 6e Sceau sur le capuchon. »',
    },
    hints: {
      skillTitle: {
        en: 'Recalling Unlabeled Symbol Marks',
        es: 'Recordar Marcas Simbólicas sin Etiqueta',
        fr: 'Retrouver les Symboles sans Étiquette',
      },
      step1TeachSkill: {
        en: 'Every symbol learned in Books I & II carries a Latin initial: Lantern=L (Lux), Anchor=A (Ancora), Hourglass=T (Tempus), Scale=I (Iustitia), Compass=V (Via), Olive=P (Pax). You can check your Compendium drawer anytime.',
        es: 'Cada símbolo aprendido en los Libros I y II tiene una inicial latina: Linterna=L, Ancla=A, Reloj=T, Balanza=I, Brújula=V, Olivo=P. Consulta el Compendio cuando quieras.',
        fr: 'Chaque symbole des Livres I–II porte une initiale latine : Lanterne=L, Ancre=A, Sablier=T, Balance=I, Boussole=V, Olivier=P. Votre Compendium reste ouvert.',
      },
      step2SpotPattern: {
        en: 'Read the 5 carved icons left-to-right: [Compass] [Scale] [Hourglass] [Anchor] [Lantern]. Convert each icon to its Latin mark.',
        es: 'Lee los 5 íconos de izquierda a derecha: [Brújula] [Balanza] [Reloj] [Ancla] [Linterna]. Convierte cada uno a su marca latina.',
        fr: 'Lisez les 5 symboles de gauche à droite : [Boussole] [Balance] [Sablier] [Ancre] [Lanterne].',
      },
      step3GuidedMove: {
        en: 'The 5 rings align to V - I - T - A - L (VITAL), and the missing 6th Seal for the brass cap is the Olive Branch (Peace).',
        es: 'Los 5 anillos forman V - I - T - A - L (VITAL), y el 6.º Sello faltante es la Rama de Olivo (Paz).',
        fr: 'Les 5 anneaux forment V - I - T - A - L (VITAL), et le 6e Sceau manquant est le Rameau d’Olivier (Paix).',
      },
    },
    completionInsight: {
      en: 'Knowledge only becomes wisdom when memory weaves separate clues into a living pattern.',
      es: 'El conocimiento solo se vuelve sabiduría cuando la memoria une pistas aisladas en un patrón vivo.',
      fr: 'Le savoir ne devient sagesse que lorsque la mémoire relie les fragments en un dessein vivant.',
    },
  },
  {
    id: 8,
    book: 3,
    trialInBook: 2,
    tool: 'cardan_grille',
    title: {
      en: 'Trial VIII · The Star-Stencil Grille',
      es: 'Prueba VIII · La Plantilla Estelar',
      fr: 'Épreuve VIII · La Grille de Cardan',
    },
    subtitle: {
      en: 'Connecting Scattered Light',
      es: 'Uniendo la Luz Dispersa',
      fr: 'Relier la Lumière Éparse',
    },
    archivistNote: {
      en: 'Journal Margin: "Three ways look clever on the surface, yet hollow at the core. Rotate the perforated brass plate until the windows align with the Olive Branch (180° — Active Peace) and isolate the true maxim."',
      es: 'Margen del Diario: «Tres caminos parecen astutos por fuera pero están vacíos. Gira la placa de latón hasta alinearla con la Rama de Olivo (180° — Paz Activa) para aislar la máxima verdadera».',
      fr: 'Marge du Journal : « Trois voies flattent l’orgueil mais sonnent creux. Tournez la plaque vers le Rameau d’Olivier (180° — Paix Active) pour révéler la vraie maxime. »',
    },
    hints: {
      skillTitle: {
        en: 'Cardan Grille Stencil Ciphers',
        es: 'Cifrado por Rejilla de Cardano',
        fr: 'Le Chiffre par Grille de Cardan',
      },
      step1TeachSkill: {
        en: 'A Cardan Grille hides a real sentence inside a dense grid of decoy words. Rotating the stencil 90° at a time exposes four completely different sentences—only one matches the moral seal.',
        es: 'Una rejilla de Cardano oculta una frase real entre palabras trampa. Al girar 90°, cada orientación revela una frase distinta.',
        fr: 'Une grille de Cardan cache une phrase dans un tableau de leurres. Chaque rotation de 90° dévoile quatre mots différents.',
      },
      step2SpotPattern: {
        en: 'Rotate through all four compass seals (Anchor, Lantern, Olive Branch, Compass) and read the 4 highlighted words aloud at each stop.',
        es: 'Gira por los cuatro sellos (Ancla, Linterna, Olivo, Brújula) y lee en voz alta las 4 palabras resaltadas en cada parada.',
        fr: 'Explorez les quatre orientations et lisez les quatre mots encadrés à chaque arrêt.',
      },
      step3GuidedMove: {
        en: 'At 180° (aligned to the Olive Branch), the cutout windows frame: SERVE · OTHERS · IN · LOVE. Press Stamp Seal.',
        es: 'A 180° (junto a la Rama de Olivo), las ventanas muestran: SERVE · OTHERS · IN · LOVE. Pulsa Sellar.',
        fr: 'À 180° (aligné sur l’Olivier), la grille encadre : SERVE · OTHERS · IN · LOVE. Validez le sceau.',
      },
    },
    completionInsight: {
      en: 'Secrets kept to feel superior rot in the dark; light shared in humble service becomes a beacon for everyone in the room.',
      es: 'Los secretos guardados para sentirse superior se apagan; la luz compartida con humildad ilumina toda la habitación.',
      fr: 'Les secrets gardés par vanité s’éteignent ; la lumière partagée humblement éclaire toute la maison.',
    },
  },
  {
    id: 9,
    book: 3,
    trialInBook: 3,
    tool: 'triptych_desk',
    title: {
      en: 'Trial IX · The Three-Book Triptych',
      es: 'Prueba IX · El Tríptico de los Tres Libros',
      fr: 'Épreuve IX · Le Triptyque des Trois Livres',
    },
    subtitle: {
      en: 'The Grand Synthesis Finale',
      es: 'La Gran Síntesis Final',
      fr: 'La Grande Synthèse Finale',
    },
    archivistNote: {
      en: 'Archivist Finale: "Lay Book I, Book II, and Book III side by side under the UV Lantern. Slide the torn margins until their broken lines unite, slot the three Pillar Symbols, and decode the final heartbeat."',
      es: 'Final del Archivista: «Coloca los Libros I, II y III lado a lado bajo la luz UV. Une los bordes rasgados, coloca los tres Símbolos Pilar y descifra el latido final».',
      fr: 'Final de l’Archiviste : « Réunissez les Livres I, II et III sous la lampe UV. Raccordez les marges déchirées, placez les trois Piliers et décodez le dernier signal. »',
    },
    unlocksMorseLetters: ALL_MORSE_LETTERS,
    hints: {
      skillTitle: {
        en: 'Synthesizing All Three Folios',
        es: 'Sintetizar los Tres Folios',
        fr: 'Synthétiser les Trois Folios',
      },
      step1TeachSkill: {
        en: 'Finale Phase 1: Turn on the UV Lantern and slide Book I (Left) and Book III (Right) horizontally until all three rings align at offset 0.',
        es: 'Fase 1: Enciende la Luz UV y desliza el Libro I y el Libro III hasta alinear los anillos en posición 0.',
        fr: 'Phase 1 : Allumez la lampe UV et alignez le Livre I et le Livre III à la position 0.',
      },
      step2SpotPattern: {
        en: 'Phase 2: Match each Book to its core pillar symbol—Book I Sight (Lantern), Book II Weight (Scale), Book III Purpose (Olive Branch).',
        es: 'Fase 2: Une cada Libro con su pilar—Libro I Vista (Linterna), Libro II Peso (Balanza), Libro III Propósito (Olivo).',
        fr: 'Phase 2 : Associez chaque Livre à son pilier—Livre I (Lanterne), Livre II (Balance), Livre III (Olivier).',
      },
      step3GuidedMove: {
        en: 'Phase 3: The unified emblem pulses A (·—), G (——·), A (·—), P (·——·), E (·) — the ancient word for selfless love: AGAPE.',
        es: 'Fase 3: El emblema unificado pulsa A (·—), G (——·), A (·—), P (·——·), E (·) — amor desinteresado: AGAPE.',
        fr: 'Phase 3 : L’emblème unifié émet A (·—), G (——·), A (·—), P (·——·), E (·) — l’amour désintéressé : AGAPE.',
      },
    },
    completionInsight: {
      en: 'You have read past the surface, weighed the choices that shape character, and united all three folios. The hidden meaning of life was never a locked vault—it is a life poured out in truth, courage, and love.',
      es: 'Has mirado más allá de la superficie, sopesado el carácter y unido los tres folios. El sentido oculto de la vida no era una bóveda cerrada: es una vida entregada en verdad, valor y amor.',
      fr: 'Vous avez dépassé les apparences, pesé ce qui forge l’âme et réuni les trois folios. Le sens caché de la vie n’était pas un coffre fermé : c’est une vie donnée dans la vérité, le courage et l’amour.',
    },
  },
];

export const UI_COPY = {
  gameTitle: { en: 'The Palm Folio', es: 'El Folio de Palma', fr: 'Le Folio de Paume' },
  gameTagline: {
    en: 'Three Books · Nine Trials · Wisdom & Morse',
    es: 'Tres Libros · Nueve Pruebas · Sabiduría y Morse',
    fr: 'Trois Livres · Neuf Épreuves · Sagesse & Morse',
  },
  compendium: { en: 'Field Compendium', es: 'Compendio de Campo', fr: 'Compendium de Terrain' },
  hintsBtn: { en: 'Teacher Hint', es: 'Pista Docente', fr: 'Indice Pédagogique' },
  stepLabel: { en: 'Step', es: 'Paso', fr: 'Étape' },
  nextHint: { en: 'Reveal Next Lesson Step', es: 'Ver Siguiente Paso', fr: 'Étape Suivante' },
  soundOn: { en: 'Audio On', es: 'Audio Activo', fr: 'Son Activé' },
  soundOff: { en: 'Muted', es: 'Silencio', fr: 'Muet' },
  bookLabel: { en: 'Book', es: 'Libro', fr: 'Livre' },
  lockedTrial: {
    en: 'Complete the prior trial to unseal this compartment.',
    es: 'Completa la prueba anterior para abrir este compartimento.',
    fr: 'Terminez l’épreuve précédente pour ouvrir ce compartiment.',
  },
  solvedBadge: { en: 'Unsealed', es: 'Descifrado', fr: 'Déscellé' },
  nextTrial: { en: 'Proceed to Next Trial', es: 'Ir a la Siguiente Prueba', fr: 'Épreuve Suivante' },
  trilogyComplete: {
    en: 'Archivist Master — All Three Folios United',
    es: 'Maestro Archivista — Los Tres Folios Unidos',
    fr: 'Maître Archiviste — Les Trois Folios Réunis',
  },
};

export const PALM_FOLIO_STORAGE_KEY = 'pocket-palm-folio-trilogy-v1';

const CANONICAL_SYMBOL_ORDER: SymbolId[] = [
  'lantern',
  'anchor',
  'hourglass',
  'scale',
  'compass',
  'olive',
];

export interface TrilogyProgress {
  activeTrialId: number;
  unlockedUpTo: number;
  solvedTrials: Record<number, boolean>;
  unlockedSymbols: SymbolId[];
  unlockedMorse: string[];
  updatedAt?: number;
}

export const DEFAULT_TRILOGY_PROGRESS: TrilogyProgress = {
  activeTrialId: 1,
  unlockedUpTo: 1,
  solvedTrials: {},
  unlockedSymbols: [],
  unlockedMorse: [],
  updatedAt: 0,
};

function clampTrialId(n: unknown): number {
  const num = Number(n);
  if (!Number.isFinite(num)) return 1;
  return Math.min(9, Math.max(1, Math.trunc(num)));
}

export function normalizeTrilogyProgress(raw?: Partial<TrilogyProgress> | null): TrilogyProgress {
  const solvedTrials: Record<number, boolean> = {};
  const symbolSet = new Set<SymbolId>(
    Array.isArray(raw?.unlockedSymbols)
      ? raw!.unlockedSymbols.filter((s): s is SymbolId => s in CORE_SYMBOLS)
      : []
  );
  const morseSet = new Set<string>(
    Array.isArray(raw?.unlockedMorse)
      ? raw!.unlockedMorse
          .map(ch => String(ch).toUpperCase())
          .filter(ch => ALL_MORSE_LETTERS.includes(ch))
      : []
  );

  let highestSolvedNext = 1;
  if (raw?.solvedTrials && typeof raw.solvedTrials === 'object') {
    for (const trial of FOLIO_TRIALS) {
      if (raw.solvedTrials[trial.id]) {
        solvedTrials[trial.id] = true;
        highestSolvedNext = Math.max(highestSolvedNext, Math.min(9, trial.id + 1));
        if (trial.teachesSymbol) symbolSet.add(trial.teachesSymbol);
        trial.unlocksMorseLetters?.forEach(ch => morseSet.add(ch));
      }
    }
  }

  const unlockedUpTo = Math.min(
    9,
    Math.max(1, clampTrialId(raw?.unlockedUpTo ?? 1), highestSolvedNext)
  );
  const activeTrialId = Math.min(unlockedUpTo, clampTrialId(raw?.activeTrialId ?? 1));

  return {
    activeTrialId,
    unlockedUpTo,
    solvedTrials,
    unlockedSymbols: CANONICAL_SYMBOL_ORDER.filter(s => symbolSet.has(s)),
    unlockedMorse: ALL_MORSE_LETTERS.filter(ch => morseSet.has(ch)),
    updatedAt: typeof raw?.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : 0,
  };
}

export function loadPalmFolioProgress(): TrilogyProgress {
  try {
    const raw = localStorage.getItem(PALM_FOLIO_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_TRILOGY_PROGRESS, solvedTrials: {}, unlockedSymbols: [], unlockedMorse: [] };
    return normalizeTrilogyProgress(JSON.parse(raw) as Partial<TrilogyProgress>);
  } catch {
    return { ...DEFAULT_TRILOGY_PROGRESS, solvedTrials: {}, unlockedSymbols: [], unlockedMorse: [] };
  }
}

export function savePalmFolioProgress(
  progress: TrilogyProgress,
  opts?: { fromRemoteSync?: boolean }
): TrilogyProgress {
  const normalized = normalizeTrilogyProgress({
    ...progress,
    updatedAt: opts?.fromRemoteSync ? progress.updatedAt || Date.now() : Date.now(),
  });
  try {
    localStorage.setItem(PALM_FOLIO_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore storage errors
  }
  if (!opts?.fromRemoteSync && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('pocket-live-sync-dirty', { detail: { slots: ['palm-folio'] } }));
  }
  return normalized;
}

export function mergePalmFolioProgress(
  localRaw: Partial<TrilogyProgress> | null | undefined,
  remoteRaw: Partial<TrilogyProgress> | null | undefined
): { merged: TrilogyProgress; changedLocal: boolean } {
  const local = normalizeTrilogyProgress(localRaw);
  const remote = normalizeTrilogyProgress(remoteRaw);

  const solvedTrials: Record<number, boolean> = {};
  const symbolSet = new Set<SymbolId>([...local.unlockedSymbols, ...remote.unlockedSymbols]);
  const morseSet = new Set<string>([...local.unlockedMorse, ...remote.unlockedMorse]);

  let highestSolvedNext = 1;
  for (const trial of FOLIO_TRIALS) {
    if (local.solvedTrials[trial.id] || remote.solvedTrials[trial.id]) {
      solvedTrials[trial.id] = true;
      highestSolvedNext = Math.max(highestSolvedNext, Math.min(9, trial.id + 1));
      if (trial.teachesSymbol) symbolSet.add(trial.teachesSymbol);
      trial.unlocksMorseLetters?.forEach(ch => morseSet.add(ch));
    }
  }

  const unlockedUpTo = Math.min(
    9,
    Math.max(local.unlockedUpTo, remote.unlockedUpTo, highestSolvedNext)
  );
  const localTs = local.updatedAt || 0;
  const remoteTs = remote.updatedAt || 0;
  const rawActive =
    remoteTs > localTs
      ? remote.activeTrialId
      : localTs > remoteTs
      ? local.activeTrialId
      : Math.max(local.activeTrialId, remote.activeTrialId);

  const merged: TrilogyProgress = {
    activeTrialId: Math.min(unlockedUpTo, Math.max(1, rawActive)),
    unlockedUpTo,
    solvedTrials,
    unlockedSymbols: CANONICAL_SYMBOL_ORDER.filter(s => symbolSet.has(s)),
    unlockedMorse: ALL_MORSE_LETTERS.filter(ch => morseSet.has(ch)),
    updatedAt: Math.max(localTs, remoteTs),
  };

  const changedLocal =
    merged.unlockedUpTo > local.unlockedUpTo ||
    Object.keys(merged.solvedTrials).some(k => !local.solvedTrials[Number(k)]) ||
    merged.unlockedSymbols.length > local.unlockedSymbols.length ||
    merged.unlockedMorse.length > local.unlockedMorse.length ||
    (remoteTs > localTs && merged.activeTrialId !== local.activeTrialId);

  return { merged, changedLocal };
}