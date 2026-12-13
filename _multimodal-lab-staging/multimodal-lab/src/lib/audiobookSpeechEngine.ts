import JSZip from 'jszip';

export type ProsodyStyle = 'nonfiction' | 'expressive' | 'study';

export type SentenceTone =
  | 'neutral'
  | 'soft'
  | 'emphatic'
  | 'question'
  | 'dialogue'
  | 'definition';

export type ToneOverride = 'auto' | 'soft' | 'emphatic' | 'slow';

export interface PronunciationRule {
  id: string;
  written: string;
  spoken: string;
  note?: string;
  isRegex?: boolean;
}

export interface ProsodySegment {
  index: number;
  original: string;
  spoken: string;
  tone: SentenceTone;
  rateMultiplier: number;
  pitch: number;
  volume: number;
  pauseAfterMs: number;
  transformations: string[];
}

export interface ReadingBookmark {
  bookId: string;
  chunkIndex: number;
  sentenceIndex: number;
  updatedAt: number;
}

export type HighlightColor = 'yellow' | 'pink' | 'blue' | 'green';

const PRONUNCIATION_STORAGE_KEY = 'multimodal_pronunciation_rules_v1';
const BOOKMARKS_STORAGE_KEY = 'multimodal_audiobook_bookmarks_v1';
const TONE_OVERRIDES_STORAGE_KEY = 'multimodal_audiobook_tone_overrides_v1';
const HIGHLIGHTS_STORAGE_KEY = 'multimodal_audiobook_highlights_v1';
const AUDIO_TIME_STORAGE_KEY = 'multimodal_local_audio_timestamps_v1';

export const DEFAULT_PRONUNCIATION_RULES: PronunciationRule[] = [
  {
    id: 'rule-rogets',
    written: "Roget's",
    spoken: 'Roh-zhays',
    note: 'French-origin thesaurus surname',
  },
  {
    id: 'rule-upanishads',
    written: 'Upanishads',
    spoken: 'Oo-pah-nee-shahds',
    note: 'World Religions reference',
  },
  {
    id: 'rule-bodhisattva',
    written: 'Bodhisattva',
    spoken: 'Boh-dee-saht-vah',
    note: 'World Religions reference',
  },
  {
    id: 'rule-archipelago',
    written: 'Archipelago',
    spoken: 'Ar-kih-pel-ah-goh',
    note: 'Oceanography & Geography',
  },
  {
    id: 'rule-steppes',
    written: 'Steppes',
    spoken: 'Steps',
    note: 'Deserts & Steppes geography',
  },
  {
    id: 'rule-hermione',
    written: 'Hermione',
    spoken: 'Her-my-oh-nee',
    note: 'Literary pronunciation example',
  },
  {
    id: 'rule-bce',
    written: 'BCE',
    spoken: 'B C E',
    note: 'Historical date era',
  },
];

export function loadPronunciationRules(): PronunciationRule[] {
  if (typeof window === 'undefined') return DEFAULT_PRONUNCIATION_RULES;
  try {
    const raw = window.localStorage.getItem(PRONUNCIATION_STORAGE_KEY);
    if (!raw) return DEFAULT_PRONUNCIATION_RULES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as PronunciationRule[];
  } catch {
    // Fallback to defaults
  }
  return DEFAULT_PRONUNCIATION_RULES;
}

export function savePronunciationRules(rules: PronunciationRule[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PRONUNCIATION_STORAGE_KEY, JSON.stringify(rules));
  } catch {
    // Ignore quota errors
  }
}

export function loadAllBookmarks(): Record<string, ReadingBookmark> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(BOOKMARKS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, ReadingBookmark>;
    }
  } catch {
    // Ignore parse errors
  }
  return {};
}

export function saveReadingBookmark(bookmark: ReadingBookmark): void {
  if (typeof window === 'undefined') return;
  try {
    const all = loadAllBookmarks();
    all[bookmark.bookId] = bookmark;
    window.localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore quota errors
  }
}

export function mergeBookmarks(
  incoming: Record<string, ReadingBookmark>
): void {
  if (typeof window === 'undefined') return;
  try {
    const existing = loadAllBookmarks();
    const merged = { ...existing, ...incoming };
    window.localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage errors
  }
}

// Human-in-the-Loop Per-Sentence Tone Overrides (keyed by `${bookId}::${chunkIndex}::${sentenceIndex}`)
export function loadAllToneOverrides(): Record<string, ToneOverride> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(TONE_OVERRIDES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, ToneOverride>;
    }
  } catch {
    // Ignore parse errors
  }
  return {};
}

export function saveToneOverride(
  bookId: string,
  chunkIndex: number,
  sentenceIndex: number,
  tone: ToneOverride
): void {
  if (typeof window === 'undefined') return;
  try {
    const all = loadAllToneOverrides();
    const key = `${bookId}::${chunkIndex}::${sentenceIndex}`;
    if (tone === 'auto') {
      delete all[key];
    } else {
      all[key] = tone;
    }
    window.localStorage.setItem(TONE_OVERRIDES_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore quota errors
  }
}

export function mergeToneOverrides(
  incoming: Record<string, ToneOverride>
): void {
  if (typeof window === 'undefined') return;
  try {
    const existing = loadAllToneOverrides();
    window.localStorage.setItem(
      TONE_OVERRIDES_STORAGE_KEY,
      JSON.stringify({ ...existing, ...incoming })
    );
  } catch {
    // Ignore storage errors
  }
}

// Color E Ink 4-Color Study Highlights (keyed by `${bookId}::${chunkIndex}::${sentenceIndex}`)
export function loadAllHighlights(): Record<string, HighlightColor> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(HIGHLIGHTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, HighlightColor>;
    }
  } catch {
    // Ignore parse errors
  }
  return {};
}

export function saveSentenceHighlight(
  bookId: string,
  chunkIndex: number,
  sentenceIndex: number,
  color: HighlightColor | null
): void {
  if (typeof window === 'undefined') return;
  try {
    const all = loadAllHighlights();
    const key = `${bookId}::${chunkIndex}::${sentenceIndex}`;
    if (!color) {
      delete all[key];
    } else {
      all[key] = color;
    }
    window.localStorage.setItem(HIGHLIGHTS_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore quota errors
  }
}

export function mergeHighlights(
  incoming: Record<string, HighlightColor>
): void {
  if (typeof window === 'undefined') return;
  try {
    const existing = loadAllHighlights();
    window.localStorage.setItem(
      HIGHLIGHTS_STORAGE_KEY,
      JSON.stringify({ ...existing, ...incoming })
    );
  } catch {
    // Ignore storage errors
  }
}

// Local Pre-Recorded Audiobook (.mp3 / .m4b) Timestamp Persistence
export function loadAudioTimestamp(fileKey: string): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(AUDIO_TIME_STORAGE_KEY);
    if (!raw) return 0;
    const parsed = JSON.parse(raw) as Record<string, number>;
    return typeof parsed[fileKey] === 'number' ? parsed[fileKey] : 0;
  } catch {
    return 0;
  }
}

export function saveAudioTimestamp(fileKey: string, seconds: number): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(AUDIO_TIME_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    parsed[fileKey] = Math.max(0, Math.floor(seconds));
    window.localStorage.setItem(AUDIO_TIME_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // Ignore storage errors
  }
}

// ---------- Number-to-Words Helpers ----------
const ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine',
  'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen',
  'seventeen', 'eighteen', 'nineteen',
];
const TENS = [
  '', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety',
];

function intUnder1000ToWords(n: number): string {
  if (n < 20) return ONES[n];
  if (n < 100) {
    const t = Math.floor(n / 10);
    const r = n % 10;
    return r === 0 ? TENS[t] : `${TENS[t]}-${ONES[r]}`;
  }
  const h = Math.floor(n / 100);
  const r = n % 100;
  return r === 0
    ? `${ONES[h]} hundred`
    : `${ONES[h]} hundred ${intUnder1000ToWords(r)}`;
}

function numberToWords(n: number): string {
  if (!Number.isFinite(n)) return String(n);
  const abs = Math.floor(Math.abs(n));
  if (abs === 0) return 'zero';
  const parts: string[] = [];
  const billions = Math.floor(abs / 1_000_000_000);
  const millions = Math.floor((abs % 1_000_000_000) / 1_000_000);
  const thousands = Math.floor((abs % 1_000_000) / 1_000);
  const rem = abs % 1_000;
  if (billions) parts.push(`${intUnder1000ToWords(billions)} billion`);
  if (millions) parts.push(`${intUnder1000ToWords(millions)} million`);
  if (thousands) parts.push(`${intUnder1000ToWords(thousands)} thousand`);
  if (rem) parts.push(intUnder1000ToWords(rem));
  return (n < 0 ? 'minus ' : '') + parts.join(' ');
}

function yearToWords(year: number): string {
  if (year >= 2000 && year <= 2009) {
    return year === 2000
      ? 'two thousand'
      : `two thousand ${ONES[year - 2000]}`;
  }
  if (year >= 2010 && year <= 2099) {
    return `twenty ${intUnder1000ToWords(year - 2000)}`;
  }
  if (year >= 1100 && year <= 1999) {
    const first = Math.floor(year / 100);
    const second = year % 100;
    if (second === 0) return `${intUnder1000ToWords(first)} hundred`;
    if (second < 10) return `${intUnder1000ToWords(first)} oh ${ONES[second]}`;
    return `${intUnder1000ToWords(first)} ${intUnder1000ToWords(second)}`;
  }
  return numberToWords(year);
}

function decadeToWords(decade: number): string {
  const first = Math.floor(decade / 100);
  const second = decade % 100;
  const decadeNames: Record<number, string> = {
    0: 'hundreds',
    10: 'tens',
    20: 'twenties',
    30: 'thirties',
    40: 'forties',
    50: 'fifties',
    60: 'sixties',
    70: 'seventies',
    80: 'eighties',
    90: 'nineties',
  };
  const tail = decadeNames[second] ?? `${intUnder1000ToWords(second)}s`;
  if (decade === 2000) return 'two thousands';
  return `${intUnder1000ToWords(first)} ${tail}`;
}

// ---------- Step 1: Text Cleaning (Strip PDF/EPUB Navigation Noise) ----------
export function cleanTextForNarration(raw: string): string {
  return raw
    // Strip URLs
    .replace(/https?:\/\/\S+/gi, ' ')
    // Strip standalone PDF/book headers/footers like "Page 42", "p. 14", "Copyright 2024", "ISBN ..."
    .replace(/^(?:page|p\.?|pp\.?)\s*\d+(?:\s*[-–]\s*\d+)?\s*$/gim, '')
    .replace(/^(?:copyright|©)\s+.*$/gim, '')
    .replace(/^ISBN(?:-1[03])?:?\s*[\dX-\s]+$/gim, '')
    .replace(/^all rights reserved\.?$/gim, '')
    // Strip inline citation/footnote markers like [1], [12], [citation needed], [a]
    .replace(/\[(?:\d{1,3}|[a-z]|citation needed|note \d+)\]/gi, '')
    // Strip markdown formatting symbols
    .replace(/#{1,6}\s+/g, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    // Clean orphaned standalone page numbers between newlines
    .replace(/\n\s*\d{1,4}\s*\n/g, '\n')
    // Collapse whitespace while keeping paragraph breaks
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ---------- Step 2: Text Normalization + Homograph Disambiguation ----------
const SAINT_NAMES =
  '(?:Thomas|Augustine|Paul|Peter|John|Francis|Patrick|George|Luke|Mark|Matthew|Jude|Joseph|Mary|Nicholas|Benedict|Clare|Jerome|Anthony|Louis|Lawrence|Helena|Lucia|Kitts|Vincent|Bernard|Martin)';

export function normalizeTextForSpeech(
  raw: string,
  customRules: PronunciationRule[] = []
): { spokenText: string; transformations: string[] } {
  let text = cleanTextForNarration(raw);
  const transformations: string[] = [];

  const track = (before: string, after: string) => {
    const label = `${before.trim()} → ${after.trim()}`;
    if (transformations.length < 6 && !transformations.includes(label)) {
      transformations.push(label);
    }
  };

  // 1. Currency: $19.99, $1,500, $5,000+
  text = text.replace(
    /\$(\d{1,3}(?:,\d{3})*|\d+)(?:\.(\d{2}))?(\+)?/g,
    (match, wholeStr: string, centsStr: string | undefined, plus: string | undefined) => {
      const whole = parseInt(wholeStr.replace(/,/g, ''), 10);
      const cents = centsStr ? parseInt(centsStr, 10) : 0;
      const dollarWord = whole === 1 ? 'dollar' : 'dollars';
      let spoken = `${numberToWords(whole)} ${dollarWord}`;
      if (cents > 0) {
        const centWord = cents === 1 ? 'cent' : 'cents';
        spoken += ` and ${numberToWords(cents)} ${centWord}`;
      }
      if (plus) spoken += ' or more';
      track(match, spoken);
      return spoken;
    }
  );

  // 2. Decibel ranges & audio specs (e.g., -18dB, 33 1/3 RPM)
  text = text.replace(/(-?)(\d+(?:\.\d+)?)\s*dB\b/gi, (match, sign: string, val: string) => {
    const num = Number(val);
    const spoken = `${sign ? 'minus ' : ''}${Number.isInteger(num) ? numberToWords(num) : val} decibels`;
    track(match, spoken);
    return spoken;
  });

  text = text.replace(/\b33\s*1\/3\s*RPM\b/gi, (match) => {
    const spoken = 'thirty-three and a third R P M';
    track(match, spoken);
    return spoken;
  });

  // 3. Percentages (e.g., 80%)
  text = text.replace(/\b(\d+(?:\.\d+)?)%/g, (match, val: string) => {
    const num = Number(val);
    const spoken = `${Number.isInteger(num) ? numberToWords(num) : val} percent`;
    track(match, spoken);
    return spoken;
  });

  // 4. Year & decade ranges (e.g., 1877–1930s, 1960s–1980s, 1990s–Present)
  text = text.replace(
    /\b(1[1-9]\d{2}|20\d{2})(s)?\s*[–—-]\s*(1[1-9]\d{2}|20\d{2})(s)?\b/g,
    (match, y1: string, s1: string | undefined, y2: string, s2: string | undefined) => {
      const left = s1 ? `the ${decadeToWords(parseInt(y1, 10))}` : yearToWords(parseInt(y1, 10));
      const right = s2 ? `the ${decadeToWords(parseInt(y2, 10))}` : yearToWords(parseInt(y2, 10));
      const spoken = `${left} to ${right}`;
      track(match, spoken);
      return spoken;
    }
  );

  // Standalone decades (e.g., 1930s)
  text = text.replace(/\b(1[5-9]\d0|20[0-2]0)s\b/g, (match, d: string) => {
    const spoken = decadeToWords(parseInt(d, 10));
    track(match, spoken);
    return spoken;
  });

  // Standalone years after prepositions ("in 1999", "by 1986", "since 1952", "from 1877")
  text = text.replace(
    /\b(in|by|since|from|until|circa|around|year)\s+(1[2-9]\d{2}|20\d{2})\b/gi,
    (match, prep: string, y: string) => {
      const spoken = `${prep} ${yearToWords(parseInt(y, 10))}`;
      track(match, spoken);
      return spoken;
    }
  );

  // 5. Context-aware "St." -> "Saint" vs "Street"
  text = text.replace(
    new RegExp(`\\bSt\\.\\s+(${SAINT_NAMES})\\b`, 'g'),
    (match, name: string) => {
      const spoken = `Saint ${name}`;
      track(match, spoken);
      return spoken;
    }
  );
  text = text.replace(/\b([A-Z][a-z]+)\s+St\.(?=\s|$|[,.!?])/g, (match, street: string) => {
    const spoken = `${street} Street`;
    track(match, spoken);
    return spoken;
  });

  // 6. Standard scholarly & reference abbreviations
  const abbrevMap: Array<[RegExp, string, string]> = [
    [/\be\.g\.,?/gi, 'for example,', 'e.g.'],
    [/\bi\.e\.,?/gi, 'that is,', 'i.e.'],
    [/\betc\./gi, 'et cetera', 'etc.'],
    [/\bvs\./gi, 'versus', 'vs.'],
    [/\bcf\./gi, 'compare', 'cf.'],
    [/\bca\.\s*/gi, 'circa ', 'ca.'],
    [/\bDr\.\s+/g, 'Doctor ', 'Dr.'],
    [/\bProf\.\s+/g, 'Professor ', 'Prof.'],
    [/\bMr\.\s+/g, 'Mister ', 'Mr.'],
    [/\bMrs\.\s+/g, 'Missus ', 'Mrs.'],
    [/\bVol\.\s*(\d+)/gi, 'Volume $1', 'Vol.'],
    [/\bCh\.\s*(\d+)/gi, 'Chapter $1', 'Ch.'],
    [/\bFig\.\s*(\d+)/gi, 'Figure $1', 'Fig.'],
  ];

  for (const [regex, replacement, label] of abbrevMap) {
    if (regex.test(text)) {
      text = text.replace(regex, replacement);
      track(label, replacement.replace('$1', '…'));
    }
  }

  // 7. Context-aware Homograph Disambiguation
  // "read" past tense ("yesterday I read", "had read", "have read", "was read", "were read", "he/she/they read the/a/it")
  text = text.replace(
    /\b(yesterday\s+\w+|had|have|has|was|were|being|already|just|previously)\s+read\b/gi,
    (match, lead: string) => {
      const spoken = `${lead} red`;
      track(match, `${lead} red (past tense)`);
      return spoken;
    }
  );

  // "read" present tense infinitive / modal ("to read", "like to read", "will read", "can read")
  text = text.replace(
    /\b(to|will|can|could|should|must|don't|cannot)\s+read\b/gi,
    (match, lead: string) => {
      const spoken = `${lead} reed`;
      track(match, `${lead} reed (present)`);
      return spoken;
    }
  );

  // "bow" -> take a bow / bow down vs bow and arrow
  text = text.replace(/\b(take\s+a|took\s+a|deep)\s+bow\b/gi, (match, lead: string) => {
    const spoken = `${lead} bough`;
    track(match, `${lead} bough (bend)`);
    return spoken;
  });

  // "live" adjective ("live camera", "live audio", "live broadcast", "live video")
  text = text.replace(
    /\blive\s+(camera|audio|video|feed|broadcast|wire|stream|session|sounding|voice)\b/gi,
    (match, noun: string) => {
      const spoken = `lyve ${noun}`;
      track(match, `lyve ${noun}`);
      return spoken;
    }
  );

  // "lead" metal ("lead pipe", "lead paint", "lead weight", "heavy lead")
  text = text.replace(
    /\blead\s+(pipe|pipes|paint|weight|weights|acid|shielding|ore)\b/gi,
    (match, noun: string) => {
      const spoken = `led ${noun}`;
      track(match, `led ${noun} (metal)`);
      return spoken;
    }
  );

  // "minute" tiny adjective ("minute detail", "minute fraction", "minute amount", "minute particles")
  text = text.replace(
    /\bminute\s+(detail|details|fraction|fractions|amount|amounts|particle|particles|scale|changes)\b/gi,
    (match, noun: string) => {
      const spoken = `my-nyoot ${noun}`;
      track(match, `my-nyoot ${noun}`);
      return spoken;
    }
  );

  // 8. Human-in-the-Loop Custom Pronunciation Rules (whole-word & Balabolka-style regex)
  const sortedRules = [...customRules]
    .filter((r) => r.written.trim().length > 0 && r.spoken.trim().length > 0)
    .sort((a, b) => b.written.length - a.written.length);

  for (const rule of sortedRules) {
    try {
      const pattern = rule.isRegex
        ? new RegExp(rule.written.trim(), 'gi')
        : new RegExp(`\\b${escapeRegExp(rule.written.trim())}\\b`, 'gi');
      if (pattern.test(text)) {
        text = text.replace(pattern, rule.spoken.trim());
        track(
          rule.written.trim(),
          `${rule.spoken.trim()} (${rule.isRegex ? 'regex' : 'custom'})`
        );
      }
    } catch {
      // Skip malformed user regex safely without interrupting playback
    }
  }

  // Smooth em-dashes and ellipses into subtle breath commas for SpeechSynthesis engines
  text = text
    .replace(/\s*—\s*/g, ', ')
    .replace(/\.\.\./g, ', ')
    .replace(/\s+/g, ' ')
    .trim();

  return { spokenText: text, transformations };
}

// ---------- Step 3: Sentence Splitting & Prosody Analysis ----------
export function splitIntoSentences(rawText: string): string[] {
  const cleaned = cleanTextForNarration(rawText);
  if (!cleaned) return [];

  // Protect common abbreviations from false sentence splits
  const placeholder = '§§DOT§§';
  const protectedText = cleaned.replace(
    /\b(Dr|Mr|Mrs|Ms|Prof|St|vs|etc|cf|ca|Vol|Ch|Fig|e\.g|i\.e|p|pp|No)\./gi,
    (m) => m.slice(0, -1) + placeholder
  );

  const paragraphs = protectedText.split(/\n{2,}/);
  const sentences: string[] = [];

  for (const para of paragraphs) {
    const parts = para
      .split(/(?<=[.!?]["”’']?)\s+(?=[A-Z0-9"“‘'(])/)
      .map((s) => s.replaceAll(placeholder, '.').trim())
      .filter((s) => s.length > 0);

    for (const part of parts) {
      // Break overly long sentences at semicolons so browser TTS stays responsive
      if (part.length > 280 && part.includes('; ')) {
        const subParts = part.split(/(?<=;)\s+/);
        sentences.push(...subParts.map((sp) => sp.trim()).filter(Boolean));
      } else {
        sentences.push(part);
      }
    }
  }

  return sentences;
}

const SOFT_CUES =
  /\b(whispered|whispering|softly|quietly|terrified|sadly|grief|tragedy|mourned|silence|fragile|gently|faintly|murmured)\b/i;
const EMPHATIC_CUES =
  /\b(shouted|exclaimed|breakthrough|revolution|critical|urgent|suddenly|exploded|warning|never|always)\b/i;
const DEFINITION_CUES =
  /\b(defined as|refers to|means|etymology|originates from|derived from|synonym|distinguished from|in contrast)\b/i;

export function buildProsodySegments(
  rawText: string,
  style: ProsodyStyle = 'nonfiction',
  customRules: PronunciationRule[] = [],
  toneOverridesBySentence: Record<number, ToneOverride> = {}
): ProsodySegment[] {
  const sentences = splitIntoSentences(rawText);

  const basePause =
    style === 'study' ? 520 : style === 'expressive' ? 380 : 280;

  return sentences.map((original, index) => {
    const { spokenText, transformations } = normalizeTextForSpeech(
      original,
      customRules
    );

    let tone: SentenceTone = 'neutral';
    let rateMultiplier = 1.0;
    let pitch = 1.0;
    let volume = 1.0;
    let pauseAfterMs = basePause;

    const isQuestion = original.trim().endsWith('?');
    const isExclamation = original.trim().endsWith('!');
    const hasDialogue = /[“”"]/.test(original);
    const hasEllipsis = /\.{3}|…/.test(original);
    const hasEmDash = /—/.test(original);

    if (SOFT_CUES.test(original)) {
      tone = 'soft';
      if (style === 'expressive') {
        rateMultiplier = 0.9;
        pitch = 0.93;
        volume = 0.86;
        pauseAfterMs += 180;
      } else {
        rateMultiplier = 0.95;
        pitch = 0.97;
        pauseAfterMs += 90;
      }
    } else if (isExclamation || (style === 'expressive' && EMPHATIC_CUES.test(original))) {
      tone = 'emphatic';
      rateMultiplier = style === 'expressive' ? 1.05 : 1.02;
      pitch = style === 'expressive' ? 1.07 : 1.03;
      pauseAfterMs += 100;
    } else if (isQuestion) {
      tone = 'question';
      rateMultiplier = 0.98;
      pitch = style === 'expressive' ? 1.06 : 1.03;
      pauseAfterMs += 140;
    } else if (DEFINITION_CUES.test(original)) {
      tone = 'definition';
      rateMultiplier = 0.95;
      pitch = 1.0;
      pauseAfterMs += 120;
    } else if (hasDialogue && style === 'expressive') {
      tone = 'dialogue';
      rateMultiplier = 1.02;
      pitch = 1.04;
      pauseAfterMs += 80;
    }

    if (hasEllipsis) pauseAfterMs += 200;
    if (hasEmDash) pauseAfterMs += 70;
    if (style === 'study') {
      rateMultiplier *= 0.93;
    }

    // Apply Human-in-the-Loop Per-Sentence Tone Override if set
    const manualOverride = toneOverridesBySentence[index];
    if (manualOverride === 'soft') {
      tone = 'soft';
      rateMultiplier = 0.88;
      pitch = 0.91;
      volume = 0.82;
      pauseAfterMs += 200;
      transformations.push('Human-in-the-Loop tone → Soft / Whisper');
    } else if (manualOverride === 'emphatic') {
      tone = 'emphatic';
      rateMultiplier = 1.06;
      pitch = 1.1;
      volume = 1.0;
      pauseAfterMs += 120;
      transformations.push('Human-in-the-Loop tone → Emphatic');
    } else if (manualOverride === 'slow') {
      tone = 'definition';
      rateMultiplier = 0.82;
      pitch = 0.98;
      volume = 1.0;
      pauseAfterMs += 260;
      transformations.push('Human-in-the-Loop tone → Slow & Careful');
    }

    return {
      index,
      original,
      spoken: spokenText,
      tone,
      rateMultiplier: Number(rateMultiplier.toFixed(2)),
      pitch: Number(pitch.toFixed(2)),
      volume: Number(volume.toFixed(2)),
      pauseAfterMs,
      transformations,
    };
  });
}

// ---------- Sequential SpeechSynthesis Playback Controller ----------
export interface SpeechPlaybackOptions {
  voiceName?: string;
  baseRate?: number;
  onSegmentStart?: (segment: ProsodySegment) => void;
  onWordBoundary?: (
    segmentIndex: number,
    charIndex: number,
    wordLength: number,
    wordText: string
  ) => void;
  onComplete?: () => void;
  onStop?: () => void;
}

export class OfflineAudiobookSpeaker {
  private cancelled = false;
  private timerId: number | null = null;

  stop(): void {
    this.cancelled = true;
    if (this.timerId !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  speakSegments(
    segments: ProsodySegment[],
    startIndex: number,
    options: SpeechPlaybackOptions = {}
  ): void {
    this.stop();
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      segments.length === 0
    ) {
      options.onComplete?.();
      return;
    }

    this.cancelled = false;
    const baseRate = options.baseRate ?? 1.0;
    const voices = window.speechSynthesis.getVoices();
    const chosenVoice = options.voiceName
      ? voices.find((v) => v.name === options.voiceName)
      : voices.find((v) => v.lang.toLowerCase().startsWith('en') && v.localService) ??
        voices.find((v) => v.lang.toLowerCase().startsWith('en'));

    const playAt = (idx: number) => {
      if (this.cancelled) return;
      if (idx >= segments.length) {
        options.onComplete?.();
        return;
      }

      const seg = segments[idx];
      if (!seg.spoken.trim()) {
        playAt(idx + 1);
        return;
      }

      const utterance = new SpeechSynthesisUtterance(seg.spoken);
      if (chosenVoice) utterance.voice = chosenVoice;
      utterance.rate = Math.min(2.0, Math.max(0.55, baseRate * seg.rateMultiplier));
      utterance.pitch = Math.min(1.5, Math.max(0.65, seg.pitch));
      utterance.volume = Math.min(1.0, Math.max(0.4, seg.volume));

      utterance.onstart = () => {
        if (!this.cancelled) {
          options.onSegmentStart?.(seg);
        }
      };

      utterance.onboundary = (ev: SpeechSynthesisEvent) => {
        if (this.cancelled) return;
        if (ev.name && ev.name !== 'word') return;
        const start = ev.charIndex ?? 0;
        let len = (ev as SpeechSynthesisEvent & { charLength?: number }).charLength ?? 0;
        if (!len || len <= 0) {
          const rest = seg.spoken.slice(start);
          const match = rest.match(/^[\w'’-]+/);
          len = match ? match[0].length : 1;
        }
        const wordText = seg.spoken.slice(start, start + len).trim();
        if (wordText) {
          options.onWordBoundary?.(seg.index, start, len, wordText);
        }
      };

      utterance.onend = () => {
        if (this.cancelled) return;
        const isLast = idx >= segments.length - 1;
        if (isLast) {
          options.onComplete?.();
        } else {
          this.timerId = window.setTimeout(() => {
            this.timerId = null;
            playAt(idx + 1);
          }, seg.pauseAfterMs);
        }
      };

      utterance.onerror = () => {
        if (!this.cancelled) {
          options.onStop?.();
        }
      };

      window.speechSynthesis.speak(utterance);
    };

    playAt(Math.max(0, startIndex));
  }
}

export function buildCleanedScriptExport(
  bookTitle: string,
  sections: Array<{ heading: string; pageOrSection: string; text: string }>,
  customRules: PronunciationRule[] = []
): Blob {
  const lines: string[] = [
    `${bookTitle}`,
    'Cleaned & Normalized Offline Narration Script (Ready for Piper TTS, Kokoro TTS, Balabolka, or Apple Spoken Content)',
    '====================================================================',
    '',
  ];

  for (const sec of sections) {
    lines.push(`${sec.pageOrSection} — ${sec.heading}`);
    lines.push('');
    const segs = buildProsodySegments(sec.text, 'nonfiction', customRules);
    lines.push(segs.map((s) => s.spoken).join(' '));
    lines.push('');
    lines.push('');
  }

  return new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
}

export async function buildChapterizedBatchZip(
  bookTitle: string,
  sections: Array<{ heading: string; pageOrSection: string; text: string }>,
  customRules: PronunciationRule[] = []
): Promise<Blob> {
  const zip = new JSZip();
  const chaptersFolder = zip.folder('chapters');

  sections.forEach((sec, idx) => {
    const num = String(idx + 1).padStart(3, '0');
    const safeSlug = `${sec.pageOrSection}-${sec.heading}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    const segs = buildProsodySegments(sec.text, 'nonfiction', customRules);
    const content = `${sec.pageOrSection}: ${sec.heading}\n\n${segs
      .map((s) => s.spoken)
      .join(' ')}\n`;
    chaptersFolder?.file(`${num}-${safeSlug || 'section'}.txt`, content);
  });

  zip.file(
    'pronunciation-rules.json',
    JSON.stringify(customRules, null, 2)
  );

  zip.file(
    'README-offline-mp3.txt',
    [
      `${bookTitle} — Offline Chapterized Audiobook Batch Pack`,
      '======================================================',
      '',
      `Contains ${sections.length} pre-cleaned, column-ordered, normalized chapter text files ready for 50x-speed offline MP3 / M4B conversion.`,
      '',
      '1. Balabolka (Windows - Free & Offline):',
      '   Open Balabolka -> Tools -> Batch File Converter -> Add all files from the "chapters/" folder -> Choose your Windows 11 Natural Voice -> Output Format: MP3.',
      '',
      '2. Piper TTS (Local Open-Source Neural AI on Windows / Mac / Linux):',
      '   For each chapter file in chapters/:',
      '   cat chapters/001-*.txt | piper --model en_US-lessac-medium.onnx --output_file 001.wav',
      '',
      '3. Kokoro TTS (Local Studio-Grade Open-Source Neural Voice):',
      '   Feed the chapters/ folder directly into your local Kokoro script to render expressive offline chapter MP3s or merge into a single M4B.',
      '',
      '4. Calibre / Voice Dream / @Voice Aloud Reader:',
      '   Drop any chapter text file directly into your mobile or desktop offline reader.',
    ].join('\n')
  );

  return zip.generateAsync({ type: 'blob' });
}

export function estimateReadingSeconds(text: string, speed = 1.0): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const wpm = 160 * Math.max(0.5, speed);
  return Math.max(1, Math.round((words / wpm) * 60));
}

export function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}
