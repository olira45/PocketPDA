// The Palm Folio: Hermetic Cipher Chain — 7 sequential chapters linking
// classical Caesar-3, Atbash Mirror, and A1Z26 ciphers with The Kybalion's 7 principles
// grounded through disciplined reflection under God as Creator.

export type CipherMethod = 'caesar-3' | 'atbash' | 'a1z26';

export interface HermeticChapter {
  number: number; // 1..7
  principle: string;
  latinAxis: string;
  cipherMethod: CipherMethod;
  cipherLabel: string;
  journalWhisper: string;
  ciphertext: string;
  decodedCipherWord: string;
  paradoxPrompt: string;
  acceptableSealKeys: string[];
  canonicalSealKey: string;
  hints: [string, string];
  wednesdayPhilosophicalNote: string;
}

export interface HermeticProgressState {
  unlockedUpTo: number; // 1..8 (8 means all 7 seals forged!)
  activeChapter: number; // 1..7
  cipherSolvedByChapter: Record<number, boolean>;
  sealKeysUnlocked: Record<number, string>;
}

const STORAGE_KEY = 'pocket-library-hermetic-game-v1';

// Pure classical cipher helpers
export function caesarCipher(text: string, shift = 3): string {
  const s = ((shift % 26) + 26) % 26;
  return text.replace(/[A-Za-z]/g, ch => {
    const base = ch <= 'Z' ? 65 : 97;
    return String.fromCharCode(((ch.charCodeAt(0) - base + s) % 26) + base);
  });
}

export function atbashCipher(text: string): string {
  return text.replace(/[A-Za-z]/g, ch => {
    const base = ch <= 'Z' ? 65 : 97;
    return String.fromCharCode(base + (25 - (ch.charCodeAt(0) - base)));
  });
}

export function a1z26Encode(text: string): string {
  const words = text.trim().split(/\s+/);
  return words
    .map(w =>
      Array.from(w.toUpperCase())
        .filter(c => c >= 'A' && c <= 'Z')
        .map(c => String(c.charCodeAt(0) - 64))
        .join('-')
    )
    .filter(Boolean)
    .join(' / ');
}

export function a1z26Decode(encoded: string): string {
  return encoded
    .split(/\s*\/\s*/)
    .map(wordBlock =>
      wordBlock
        .split(/[-\s]+/)
        .map(numStr => {
          const n = parseInt(numStr, 10);
          return n >= 1 && n <= 26 ? String.fromCharCode(64 + n) : '';
        })
        .join('')
    )
    .filter(Boolean)
    .join(' ');
}

export function normalizeSealInput(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/^(THE|A|AN)\s+/i, '')
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const HERMETIC_CHAPTERS: HermeticChapter[] = [
  {
    number: 1,
    principle: '1. Principle of Mentalism',
    latinAxis: 'Origin of Directed Thought',
    cipherMethod: 'caesar-3',
    cipherLabel: 'Caesar Shift -3 (shift each letter backward 3)',
    journalWhisper: 'Before ink touches parchment or brick meets mortar, the blueprint lives inside attentive thought.',
    ciphertext: caesarCipher('GUARD THE MIND', 3),
    decodedCipherWord: 'GUARD THE MIND',
    paradoxPrompt:
      'Scenario: Two apprentices enter the same library room with identical books—one rushes chaotically and recalls nothing; the other orders attention before reading page one. Name the one-word Seal Key describing the arena where stewardship begins.',
    acceptableSealKeys: ['MIND', 'THOUGHT', 'ATTENTION', 'MENTALISM', 'GUARD THE MIND'],
    canonicalSealKey: 'MIND',
    hints: [
      'Caesar Shift-3: subtract 3 steps in the alphabet (D→A, U→R, J→G). Check the final word of the margin note.',
      'The margin whisper decodes to "GUARD THE MIND". Enter MIND to forge Seal #1.',
    ],
    wednesdayPhilosophicalNote:
      'Ancient thinkers noted that outer habits mirror the inner mind. Under God the Creator—whose sovereign Mind orders reality itself—stewarding our daily thoughts (Philippians 4:8) keeps study clean before action begins.',
  },
  {
    number: 2,
    principle: '2. Principle of Correspondence',
    latinAxis: 'As Above, So Below — Pattern Across Scales',
    cipherMethod: 'atbash',
    cipherLabel: 'Atbash Mirror (A↔Z, B↔Y, C↔X ...)',
    journalWhisper: 'What happens quietly inside a five-minute morning choice echoes across whole seasons of character.',
    ciphertext: atbashCipher('SMALL MIRRORS GREAT'),
    decodedCipherWord: 'SMALL MIRRORS GREAT',
    paradoxPrompt:
      'Scenario (Seal #1 MIND active): Look at your own daily study notebook: if unexamined shortcuts appear in tiny homework footnotes, they reliably reappear later in major life decisions. Enter the one-word Seal Key naming a reflection across scales.',
    acceptableSealKeys: ['MIRROR', 'PATTERN', 'CORRESPONDENCE', 'ECHO', 'SMALL MIRRORS GREAT'],
    canonicalSealKey: 'MIRROR',
    hints: [
      'Atbash flips A↔Z, M↔N, S↔H. Notice the center word starting with N in ciphertext (which mirrors M).',
      'The whisper decodes to "SMALL MIRRORS GREAT". Enter MIRROR to forge Seal #2.',
    ],
    wednesdayPhilosophicalNote:
      'Small faithful habits act like a scale-model mirror of larger integrity. Jesus teaches the same pattern in plain words: faithfulness in a little thing prepares trustworthiness over much.',
  },
  {
    number: 3,
    principle: '3. Principle of Vibration',
    latinAxis: 'Continuous Motion & Quiet Energy',
    cipherMethod: 'a1z26',
    cipherLabel: 'A1Z26 Number-Letter (1=A, 2=B ... 26=Z)',
    journalWhisper: 'Nothing created stands truly dead or static—sound, light, attention, and habit carry measurable cadence.',
    ciphertext: a1z26Encode('STEADY MOTION'),
    decodedCipherWord: 'STEADY MOTION',
    paradoxPrompt:
      'Scenario (Seal #2 MIRROR active): A parked mind grows dull and anxious while disciplined daily curiosity keeps mental gears humming without friction. Enter the one-word Seal Key naming active movement rather than stagnation.',
    acceptableSealKeys: ['MOTION', 'CADENCE', 'VIBRATION', 'RHYTHM', 'MOVEMENT'],
    canonicalSealKey: 'MOTION',
    hints: [
      '13 is the 13th letter (M), 15 is O, 20 is T. Decode the second block after the slash.',
      'The numbers decode to "STEADY MOTION". Enter MOTION to forge Seal #3.',
    ],
    wednesdayPhilosophicalNote:
      'Physics and human character share one picture here: stagnant water clouds quickly, while gentle steady motion clears the stream—even two honest pages a day build momentum.',
  },
  {
    number: 4,
    principle: '4. Principle of Polarity',
    latinAxis: 'Finding Steady Center Between Opposites',
    cipherMethod: 'caesar-3',
    cipherLabel: 'Caesar Shift -3',
    journalWhisper: 'Cold cynicism and naive gullibility sit at opposite ends of one continuum—truth lives in balanced discernment.',
    ciphertext: caesarCipher('HOLD THE CENTER', 3),
    decodedCipherWord: 'HOLD THE CENTER',
    paradoxPrompt:
      'Scenario (Seal #3 MOTION active): When pressured by exams, your work swings either toward numb procrastination or sleepless overcontrol. Enter the one-word Seal Key naming the steady point between opposite extremes.',
    acceptableSealKeys: ['CENTER', 'CENTRE', 'BALANCE', 'POLARITY', 'MIDDLE'],
    canonicalSealKey: 'CENTER',
    hints: [
      'Shift every letter backward by 3 (K→H, R→O, O→L, G→D). Notice the third word.',
      'The whisper decodes to "HOLD THE CENTER". Enter CENTER to forge Seal #4.',
    ],
    wednesdayPhilosophicalNote:
      'C.S. Lewis loved showing that errors usually hunt in opposite pairs. Holding the steady center avoids both lazy apathy and anxious burnout while honoring truth with humility.',
  },
  {
    number: 5,
    principle: '5. Principle of Rhythm',
    latinAxis: 'The Pendulum of Work, Season & Rest',
    cipherMethod: 'atbash',
    cipherLabel: 'Atbash Mirror (A↔Z)',
    journalWhisper: 'Tides rise and ebb; lungs breathe in and release; honest human work requires deliberate rest.',
    ciphertext: atbashCipher('WORK AND REST'),
    decodedCipherWord: 'WORK AND REST',
    paradoxPrompt:
      'Scenario (Seal #4 CENTER active): You have worked intensely for days and feel the mental swing pulling back sharply toward fatigue. Ignoring the out-breath steals tomorrow’s strength. Enter the Seal Key naming wise alternation between exertion and quiet renewal.',
    acceptableSealKeys: ['REST', 'RHYTHM', 'PENDULUM', 'SABBATH', 'BREATH'],
    canonicalSealKey: 'REST',
    hints: [
      'Atbash flips R↔I, E↔V, S↔H, T↔G. Decode the last four letters: IVHG.',
      'The whisper decodes to "WORK AND REST". Enter REST to forge Seal #5.',
    ],
    wednesdayPhilosophicalNote:
      'Creation itself builds rest into the weekly cadence (Genesis 2:2; Mark 6:31). Stepping back deliberately is not quitting; it preserves sound judgment for tomorrow’s craft.',
  },
  {
    number: 6,
    principle: '6. Principle of Cause & Effect',
    latinAxis: 'Every Choice Sows a Downstream Consequence',
    cipherMethod: 'a1z26',
    cipherLabel: 'A1Z26 Number-Letter (1=A ... 26=Z)',
    journalWhisper: 'Luck is a short name for uncounted causes; character is built seed by daily seed.',
    ciphertext: a1z26Encode('SOW WITH CARE'),
    decodedCipherWord: 'SOW WITH CARE',
    paradoxPrompt:
      'Scenario (Seal #5 REST active): A persuasive tactic wins a short debate quickly, yet leaves distrust and resentment behind in the room. Applying Peace Studies and cause-and-effect asks what crop your means will yield. Enter the one-word Seal Key.',
    acceptableSealKeys: ['CARE', 'CAUSE', 'HARVEST', 'SEED', 'CHOICE', 'CONSEQUENCE'],
    canonicalSealKey: 'CARE',
    hints: [
      'Look at the final 4-number cluster after the second slash: 3-1-18-5 (3=C, 1=A, 18=R, 5=E).',
      'The cipher decodes to "SOW WITH CARE". Enter CARE to forge Seal #6.',
    ],
    wednesdayPhilosophicalNote:
      'Nothing we speak or build stays weightless. As Galatians 6:7 reminds us alongside Peace Studies: weighing what our words sow in real human lives protects dignity and trust.',
  },
  {
    number: 7,
    principle: '7. Principle of Gender / Mental Balance',
    latinAxis: 'Creative Synthesis & Ordered Wisdom',
    cipherMethod: 'caesar-3',
    cipherLabel: 'Caesar Shift -3',
    journalWhisper: 'Analytical rigor generates clean timber; patient receptivity and love shape a welcoming home.',
    ciphertext: caesarCipher('WISDOM IN BALANCE', 3),
    decodedCipherWord: 'WISDOM IN BALANCE',
    paradoxPrompt:
      'Final Paradox (All 6 prior Seals linked): Sharp logic without empathy turns cold, while warm intention without rigor loses structure. Enter the final Seal Key uniting analytical focus and patient receptivity under the Creator.',
    acceptableSealKeys: ['WISDOM', 'BALANCE', 'HARMONY', 'SYNTHESIS'],
    canonicalSealKey: 'WISDOM',
    hints: [
      'Shift backward 3 steps on the opening word (Z→W, L→I, V→S, G→D, R→O, P→M).',
      'The final whisper decodes to "WISDOM IN BALANCE". Enter WISDOM to complete Seal #7.',
    ],
    wednesdayPhilosophicalNote:
      'All seven observations converge into everyday wisdom: clarity of mind, consistency in small habits, steady center between extremes, honest rest, careful responsibility, and humble love grounded under Almighty God.',
  },
];

export function loadHermeticProgress(): HermeticProgressState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as HermeticProgressState;
  } catch {}
  return {
    unlockedUpTo: 1,
    activeChapter: 1,
    cipherSolvedByChapter: {},
    sealKeysUnlocked: {},
  };
}

export function saveHermeticProgress(state: HermeticProgressState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

export function verifyCipherDecode(chapter: HermeticChapter, userInput: string): boolean {
  const norm = normalizeSealInput(userInput);
  if (!norm) return false;
  const target = normalizeSealInput(chapter.decodedCipherWord);
  const words = target.split(' ');
  const key = words[words.length - 1];
  return norm === target || (key.length >= 4 && norm === key);
}

export function verifySealAttempt(
  state: HermeticProgressState,
  chapterNum: number,
  userSealInput: string
): { unlocked: boolean; nextState: HermeticProgressState; matchedKey: string } {
  const chapter = HERMETIC_CHAPTERS.find(c => c.number === chapterNum);
  if (!chapter) return { unlocked: false, nextState: state, matchedKey: '' };
  const norm = normalizeSealInput(userSealInput);
  const matched = chapter.acceptableSealKeys.some(k => normalizeSealInput(k) === norm);
  if (!matched) return { unlocked: false, nextState: state, matchedKey: '' };

  const nextUnlocked = Math.max(state.unlockedUpTo, chapter.number + 1);
  const nextState: HermeticProgressState = {
    unlockedUpTo: Math.min(8, nextUnlocked),
    activeChapter: chapter.number < 7 ? chapter.number + 1 : 7,
    cipherSolvedByChapter: { ...state.cipherSolvedByChapter, [chapter.number]: true },
    sealKeysUnlocked: { ...state.sealKeysUnlocked, [chapter.number]: chapter.canonicalSealKey },
  };
  saveHermeticProgress(nextState);
  return { unlocked: true, nextState, matchedKey: chapter.canonicalSealKey };
}
