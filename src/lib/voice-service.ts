import { APP_LANG_LABELS, type AppLang } from './i18n';
import { callAndroidAsync } from './pda-db';

export type VoiceState = 'idle' | 'listening' | 'speaking';

export interface VoiceStatusSnapshot {
  state: VoiceState;
  source: string;
  transcript: string;
  error: string;
}

type Listener = (snap: VoiceStatusSnapshot) => void;

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript?: string }> & { isFinal?: boolean }> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  onspeechend?: (() => void) | null;
  onnomatch?: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

const listeners = new Set<Listener>();
let snapshot: VoiceStatusSnapshot = { state: 'idle', source: '', transcript: '', error: '' };
let activeRecognition: SpeechRecognitionInstance | null = null;
let androidTtsHandlers = new Map<string, { onEnd?: () => void; onError?: (err: string) => void }>();
let speechGen = 0;

if (typeof window !== 'undefined') {
  window.__pocketTtsEvent = (utteranceId: string, status: 'start' | 'done' | 'error') => {
    if (status === 'start') return;
    const handler = androidTtsHandlers.get(utteranceId);
    if (!handler) return;
    androidTtsHandlers.delete(utteranceId);
    if (androidTtsHandlers.size === 0 && snapshot.state === 'speaking') {
      updateSnapshot({ state: 'idle' });
    }
    if (status === 'done') handler.onEnd?.();
    else handler.onError?.('Android text-to-speech could not speak this passage.');
  };
}

function updateSnapshot(patch: Partial<VoiceStatusSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  listeners.forEach(fn => {
    try {
      fn(snapshot);
    } catch {}
  });
}

export function getVoiceSnapshot(): VoiceStatusSnapshot {
  return snapshot;
}

export function subscribeVoiceState(fn: Listener): () => void {
  listeners.add(fn);
  fn(snapshot);
  return () => {
    listeners.delete(fn);
  };
}

export function hasNativeAndroidTts(): boolean {
  try {
    return Boolean(window.AndroidBridge?.isTtsAvailable?.());
  } catch {
    return false;
  }
}

export function hasSpeechSynthesisSupport(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function hasSpeechEngine(): boolean {
  return hasNativeAndroidTts() || hasSpeechSynthesisSupport();
}

export function hasSpeechRecognition(): boolean {
  try {
    if (window.AndroidBridge?.isSpeechRecognitionAvailable?.()) return true;
  } catch {}
  if (typeof window === 'undefined') return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

const BIBLE_BOOK_NAMES = [
  'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy', 'Joshua', 'Judges', 'Ruth',
  '1 Samuel', '2 Samuel', '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles',
  'Ezra', 'Nehemiah', 'Esther', 'Job', 'Psalms', 'Psalm', 'Proverbs', 'Ecclesiastes',
  'Song of Solomon', 'Song of Songs', 'Isaiah', 'Jeremiah', 'Lamentations', 'Ezekiel', 'Daniel',
  'Hosea', 'Joel', 'Amos', 'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah',
  'Haggai', 'Zechariah', 'Malachi',
  'Matthew', 'Mark', 'Luke', 'John', 'Acts', 'Romans',
  '1 Corinthians', '2 Corinthians', 'Galatians', 'Ephesians', 'Philippians', 'Colossians',
  '1 Thessalonians', '2 Thessalonians', '1 Timothy', '2 Timothy', 'Titus', 'Philemon',
  'Hebrews', 'James', '1 Peter', '2 Peter', '1 John', '2 John', '3 John', 'Jude', 'Revelation',
];

const BIBLE_BOOK_PATTERN = BIBLE_BOOK_NAMES
  .slice()
  .sort((a, b) => b.length - a.length)
  .map(name => name.replace(/\s+/g, '\\s+'))
  .join('|');

const SCRIPTURE_REGEX = new RegExp(
  `\\b(${BIBLE_BOOK_PATTERN})\\s+(\\d{1,3}):(\\d{1,3})(?:\\s*[–-]\\s*(\\d{1,3}))?\\b`,
  'gi'
);

function ordinalWord(numStr: string): string {
  if (numStr === '1') return 'First';
  if (numStr === '2') return 'Second';
  if (numStr === '3') return 'Third';
  return numStr;
}

/**
 * Normalizes written text for calm, natural spoken TTS output without altering on-screen text.
 */
export function normalizeForSpeech(text: string): string {
  let out = text;

  // 1. Written acronym W.E.D.N.E.S.D.A.Y. (and spaced/period variants or all-caps WEDNESDAY) -> "Wednesday"
  out = out.replace(/\bW\s*\.?\s*E\s*\.?\s*D\s*\.?\s*N\s*\.?\s*E\s*\.?\s*S\s*\.?\s*D\s*\.?\s*A\s*\.?\s*Y\.?/g, 'Wednesday');
  out = out.replace(/\bw\.e\.d\.n\.e\.s\.d\.a\.y\.?/gi, 'Wednesday');

  // 2. Citations like [Book Title, p. 42], [Book Title, pp. 42-45], [Note: Title], (p. 42)
  out = out.replace(/\[Note:\s*([^\]]+)\]/gi, 'from note $1');
  out = out.replace(/\[([^[\]]+?),\s*pp?\.\s*(\d+)(?:\s*[–-]\s*(\d+))?\]/gi, (_m, title: string, p1: string, p2?: string) =>
    p2 ? `from ${title.trim()}, pages ${p1} to ${p2}` : `from ${title.trim()}, page ${p1}`
  );
  out = out.replace(/\(\s*pp?\.\s*(\d+)(?:\s*[–-]\s*(\d+))?\s*\)/gi, (_m, p1: string, p2?: string) =>
    p2 ? `pages ${p1} to ${p2}` : `page ${p1}`
  );

  // 3. Scripture references (e.g. Psalm 139:14 -> "Psalm 139, verse 14", 1 John 4:19 -> "First John chapter 4, verse 19")
  out = out.replace(SCRIPTURE_REGEX, (_m, bookRaw: string, chap: string, v1: string, v2?: string) => {
    const cleanBook = bookRaw.replace(/\s+/g, ' ').trim();
    const versePhrase = v2 ? `verses ${v1} to ${v2}` : `verse ${v1}`;
    const numbered = cleanBook.match(/^([123])\s+(.+)$/);
    if (numbered) {
      return `${ordinalWord(numbered[1])} ${numbered[2]} chapter ${chap}, ${versePhrase}`;
    }
    if (/^psalms?$/i.test(cleanBook)) {
      return `Psalm ${chap}, ${versePhrase}`;
    }
    return `${cleanBook} chapter ${chap}, ${versePhrase}`;
  });

  // 4. Version tags like v3.4 or v1.3.1 -> "version 3 point 4" / "version 1 point 3 point 1"
  out = out.replace(/\bv(\d+(?:\.\d+)+)\b/gi, (_m, ver: string) => `version ${ver.split('.').join(' point ')}`);

  // 4b. Poetic contractions & Roman numerals in titles ("Holy Sonnet X" -> "Holy Sonnet Ten")
  const romanMap: Record<string, string> = {
    I: 'One', II: 'Two', III: 'Three', IV: 'Four', V: 'Five', VI: 'Six', VII: 'Seven', VIII: 'Eight', IX: 'Nine', X: 'Ten',
    XI: 'Eleven', XII: 'Twelve', XLIII: 'Forty-Three', CXVI: 'One Hundred Sixteen',
  };
  out = out.replace(
    /\b(Sonnet|Holy\s+Sonnet|Psalm|Book|Chapter|Part|Act|Scene|Love)\s+\(?(XLIII|CXVI|XII|XI|VIII|VII|VI|IV|III|II|IX|X|V|I)\)?\b/g,
    (_m, label: string, rn: string) => `${label} ${romanMap[rn] || rn}`
  );
  out = out
    .replace(/\bo['’]er\b/gi, 'over')
    .replace(/\bne['’]er\b/gi, 'never')
    .replace(/\be['’]er\b/gi, 'ever')
    .replace(/\boft\b/gi, 'often')
    .replace(/\b['’]tis\b/gi, 'it is')
    .replace(/\bthro['’]/gi, 'through');

  // 4c. Surgical phonetic pronunciations for Biblical names so Wednesday speaks them naturally
  out = out
    .replace(/\bZebulun\b/g, 'Zeb-yoo-lun')
    .replace(/\bNaphtali\b/g, 'Naf-tuh-lie')
    .replace(/\bIssachar\b/g, 'Iss-uh-kar')
    .replace(/\bGoliath\b/g, 'Go-lie-uth')
    .replace(/\bNaomi\b/g, 'Nay-oh-me')
    .replace(/\bGalilee\b/g, 'Gal-uh-lee');

  // 5. Strip raw markdown & bullet symbols
  out = out
    .replace(/[*#`_~]/g, '')
    .replace(/[•▪◦]/g, ', ')
    .replace(/\s*—\s*/g, ', ')
    .replace(/\s*\n+\s*/g, '. ')
    .replace(/\.\s*\./g, '.')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return out;
}

let speechUnlocked = false;

/**
 * Unlocks iOS Safari / WebKit speech synthesis cleanly on the first user gesture.
 */
export function unlockSpeechOnGesture(): void {
  if (speechUnlocked || !hasSpeechSynthesisSupport()) return;
  try {
    if (window.speechSynthesis.paused) window.speechSynthesis.resume();
    const silent = new SpeechSynthesisUtterance('');
    silent.volume = 0;
    window.speechSynthesis.speak(silent);
    speechUnlocked = true;
  } catch {}
}

if (typeof window !== 'undefined') {
  const gestureUnlock = () => unlockSpeechOnGesture();
  window.addEventListener('pointerdown', gestureUnlock, { once: true, passive: true });
  window.addEventListener('touchstart', gestureUnlock, { once: true, passive: true });
  if (hasSpeechSynthesisSupport()) {
    try {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.addEventListener?.('voiceschanged', () => {
        window.speechSynthesis.getVoices();
      });
    } catch {}
  }
}

export const DEFAULT_GENTLEMAN_PITCH = 0.94;

function getPreferredVoicePitch(): number {
  try {
    const raw = localStorage.getItem('pocket-library-wednesday-prefs-v1');
    if (raw) {
      const parsed = JSON.parse(raw) as { voicePitch?: number };
      if (typeof parsed.voicePitch === 'number' && Number.isFinite(parsed.voicePitch)) {
        return Math.max(0.7, Math.min(1.4, parsed.voicePitch));
      }
    }
  } catch {}
  return DEFAULT_GENTLEMAN_PITCH;
}

function normalizeLang(lang: string): string {
  return (lang || 'en-US').replace(/_/g, '-').trim();
}

const pinnedWednesdayVoices = new Map<string, string>();

export function pickWebVoice(
  bcp47: string,
  preferMale = true,
  voicesOverride?: SpeechSynthesisVoice[]
): SpeechSynthesisVoice | undefined {
  const voices =
    voicesOverride ?? (hasSpeechSynthesisSupport() ? window.speechSynthesis.getVoices() : []);
  if (!voices.length) return undefined;
  const target = normalizeLang(bcp47).toLowerCase();
  const prefix = target.split('-')[0];
  const langVoices = voices.filter(v => normalizeLang(v.lang).toLowerCase().startsWith(prefix));
  const pool = langVoices.length > 0 ? langVoices : voices;

  if (preferMale) {
    const maleNames = [
      'daniel', 'aaron', 'arthur', 'reed', 'evan', 'alex', 'fred',
      'guy', 'andrew', 'brian', 'christopher', 'eric', 'ryan',
      'liam', 'george', 'oliver', 'david', 'mark', 'matthew',
      'tom', 'james', 'eddy', 'rocko', 'grandpa', 'jacques', 'thomas',
      'jorge', 'juan', 'diego', 'paul', 'henri', 'rishi', 'male',
    ];
    const maleCodes = ['iom', 'tpd', 'iol', 'gbd'];
    const femaleNames = [
      'female', 'woman', 'girl', 'samantha', 'victoria', 'karen', 'zira', 'jenny', 'aria',
      'ava', 'susan', 'libby', 'sonia', 'hazel', 'nicky', 'shelley',
      'sandy', 'flo', 'kathy', 'moira', 'tessa', 'amelie', 'amélie', 'paulina', 'monica', 'mónica',
      'fiona', 'veena', 'lekha', 'alexa', 'alexandra',
    ];
    const femaleCodes = ['sfg', 'tpf', 'iob'];
    const hasWord = (text: string, words: string[]) =>
      words.some(w => new RegExp(`(?:^|[^a-z])${w}(?:$|[^a-z])`, 'i').test(text));
    const scored = [...pool].sort((a, b) => {
      const score = (v: SpeechSynthesisVoice) => {
        const n = v.name.toLowerCase();
        const isExplicitMale = hasWord(n, maleNames) || maleCodes.some(c => n.includes(c));
        const isDefaultGoogleFemale =
          n === 'google us english' || n === 'google deutsch' || n === 'google español' || n.includes('english female');
        const isFemale =
          !isExplicitMale && (isDefaultGoogleFemale || hasWord(n, femaleNames) || femaleCodes.some(c => n.includes(c)));
        let s = 0;
        if (normalizeLang(v.lang).toLowerCase() === target) s += 3;
        if (isExplicitMale) s += 16;
        if (isFemale) s -= 18;
        if (n.includes('natural') || n.includes('neural') || n.includes('wavenet') || n.includes('studio')) s += 22;
        if (n.includes('online') || n.includes('enhanced') || n.includes('premium')) s += 14;
        if (n.includes('espeak') || n.includes('compact') || n.includes('robot')) s -= 25;
        return s;
      };
      return score(b) - score(a);
    });
    if (scored[0]) {
      const pinnedName = pinnedWednesdayVoices.get(prefix);
      if (pinnedName) {
        const locked = pool.find(v => v.name === pinnedName);
        if (locked) return locked;
      }
      pinnedWednesdayVoices.set(prefix, scored[0].name);
      return scored[0];
    }
  }

  return (
    pool.find(v => normalizeLang(v.lang).toLowerCase() === target) ||
    pool[0]
  );
}

export function preparePoemSpeechUnits(
  titleAndAuthor: string,
  stanzas: string[]
): Array<{ text: string; stanzaIndex: number; pauseMsAfter: number }> {
  const units: Array<{ text: string; stanzaIndex: number; pauseMsAfter: number }> = [];
  if (titleAndAuthor.trim()) {
    units.push({ text: titleAndAuthor.trim(), stanzaIndex: -1, pauseMsAfter: 750 });
  }
  stanzas.forEach((stanza, sIdx) => {
    const lines = stanza
      .split('\n')
      .map(l => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    // Speak stanza smoothly with line pauses (~350ms) and stanza breath pause (~900ms)
    // while keeping each queued utterance concise (< 12s) so iOS Safari never truncates!
    for (let i = 0; i < lines.length; i += 2) {
      const pair = lines.slice(i, i + 2).join('. ');
      const isEndOfStanza = i + 2 >= lines.length;
      units.push({
        text: pair,
        stanzaIndex: sIdx,
        pauseMsAfter: isEndOfStanza ? 900 : 350,
      });
    }
  });
  return units;
}

let poemPlaybackToken = 0;

export function stopSpeaking(): void {
  speechGen += 1;
  poemPlaybackToken += 1;
  androidTtsHandlers.clear();
  try {
    window.AndroidBridge?.stopSpeaking?.();
  } catch {}
  if (hasSpeechSynthesisSupport()) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
  if (snapshot.state === 'speaking') {
    updateSnapshot({ state: 'idle' });
  }
}

function speakSingleUnitWithoutReset(
  rawText: string,
  token: number,
  options: { lang?: AppLang; rate?: number; source?: string }
): Promise<boolean> {
  return new Promise(resolve => {
    if (token !== poemPlaybackToken) {
      resolve(false);
      return;
    }
    const clean = normalizeForSpeech(rawText);
    if (!clean) {
      resolve(true);
      return;
    }
    const bcp47 = options.lang ? APP_LANG_LABELS[options.lang].bcp47 : 'en-US';
    const rate = Math.max(0.5, Math.min(2.0, options.rate ?? 0.94));
    const pitch = getPreferredVoicePitch();
    const source = options.source || 'poetry';

    updateSnapshot({ state: 'speaking', source, error: '' });

    if (hasNativeAndroidTts() && window.AndroidBridge?.speakText) {
      const uttId = `poem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      androidTtsHandlers.set(uttId, {
        onEnd: () => resolve(token === poemPlaybackToken),
        onError: () => resolve(false),
      });
      try {
        if (window.AndroidBridge.speakText(uttId, clean, bcp47, rate, pitch, true)) return;
        androidTtsHandlers.delete(uttId);
      } catch {
        androidTtsHandlers.delete(uttId);
      }
    }

    if (hasSpeechSynthesisSupport()) {
      try {
        const utter = new SpeechSynthesisUtterance(clean);
        utter.lang = bcp47;
        utter.rate = rate;
        utter.pitch = pitch;
        const v = pickWebVoice(bcp47, true);
        if (v) utter.voice = v;
        utter.onend = () => resolve(token === poemPlaybackToken);
        utter.onerror = () => resolve(false);
        window.speechSynthesis.speak(utter);
        return;
      } catch {}
    }
    resolve(false);
  });
}

/**
 * iOS-safe stanza-by-stanza queued poem recitation guarded by playbackToken
 * with ~350ms line breath pauses and ~900ms stanza pauses.
 */
export async function speakPoemStanzas(
  titleAndAuthor: string,
  stanzas: string[],
  options?: {
    lang?: AppLang;
    rate?: number;
    onStanzaChange?: (idx: number) => void;
    onDone?: () => void;
  }
): Promise<void> {
  stopSpeaking();
  unlockSpeechOnGesture();
  const token = ++poemPlaybackToken;
  const units = preparePoemSpeechUnits(titleAndAuthor, stanzas);

  for (const unit of units) {
    if (token !== poemPlaybackToken) break;
    options?.onStanzaChange?.(unit.stanzaIndex);
    const ok = await speakSingleUnitWithoutReset(unit.text, token, {
      lang: options?.lang || 'en',
      rate: options?.rate ?? 0.92,
      source: 'poetry',
    });
    if (!ok || token !== poemPlaybackToken) break;
    await new Promise<void>(r => window.setTimeout(r, unit.pauseMsAfter));
  }
  if (token === poemPlaybackToken) {
    updateSnapshot({ state: 'idle' });
    options?.onDone?.();
  }
}

export function speakUtterance(options: {
  text: string;
  bcp47?: string;
  lang?: AppLang;
  rate?: number;
  pitch?: number;
  preferMale?: boolean;
  source?: string;
  onEnd?: () => void;
  onError?: (msg: string) => void;
}): boolean {
  const rawClean = options.text.trim();
  if (!rawClean) {
    options.onEnd?.();
    return false;
  }
  const clean = normalizeForSpeech(rawClean);
  if (!clean) {
    options.onEnd?.();
    return false;
  }
  const bcp47 = options.bcp47 || (options.lang ? APP_LANG_LABELS[options.lang].bcp47 : 'en-US');
  const rate = Math.max(0.5, Math.min(2.0, options.rate ?? 1));
  const pitch = Math.max(0.7, Math.min(1.4, options.pitch ?? getPreferredVoicePitch()));
  const preferMale = true; // Unified Wednesday voice across all platforms
  const source = options.source || 'app';

  stopSpeaking();
  unlockSpeechOnGesture();
  const gen = ++speechGen;
  updateSnapshot({ state: 'speaking', source, error: '' });

  // Prefer native Android TTS when running inside PocketPDA APK
  if (hasNativeAndroidTts() && window.AndroidBridge?.speakText) {
    const uttId = `utt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    androidTtsHandlers.set(uttId, {
      onEnd: () => {
        if (gen !== speechGen) return;
        updateSnapshot({ state: 'idle' });
        options.onEnd?.();
      },
      onError: err => {
        if (gen !== speechGen) return;
        updateSnapshot({ state: 'idle', error: err });
        options.onError?.(err);
      },
    });
    try {
      const ok = window.AndroidBridge.speakText(uttId, clean, bcp47, rate, pitch, preferMale);
      if (ok) return true;
      androidTtsHandlers.delete(uttId);
    } catch {
      androidTtsHandlers.delete(uttId);
    }
  }

  if (hasSpeechSynthesisSupport()) {
    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = bcp47;
      utter.rate = rate;
      utter.pitch = pitch;
      const v = pickWebVoice(bcp47, preferMale);
      if (v) utter.voice = v;
      utter.onend = () => {
        if (gen !== speechGen) return;
        updateSnapshot({ state: 'idle' });
        options.onEnd?.();
      };
      utter.onerror = ev => {
        if (gen !== speechGen) return;
        if (ev.error === 'interrupted' || ev.error === 'canceled') {
          updateSnapshot({ state: 'idle' });
          return;
        }
        updateSnapshot({ state: 'idle', error: 'Speech playback error.' });
        options.onError?.('Speech playback failed.');
      };
      window.speechSynthesis.speak(utter);
      return true;
    } catch {
      updateSnapshot({ state: 'idle' });
      options.onError?.('Speech synthesis is unavailable.');
      return false;
    }
  }

  updateSnapshot({ state: 'idle', error: 'No speech engine available on this device.' });
  options.onError?.('No speech engine is available in this browser or device.');
  return false;
}

export function speakWord(word: string, lang: AppLang = 'en', rate = 1): boolean {
  return speakUtterance({
    text: word,
    lang,
    rate,
    preferMale: true,
    source: 'dictionary',
  });
}

export function stopListening(): void {
  try {
    window.AndroidBridge?.stopVoiceListen?.();
  } catch {}
  if (activeRecognition) {
    try {
      activeRecognition.abort();
    } catch {}
    activeRecognition = null;
  }
  if (snapshot.state === 'listening') {
    updateSnapshot({ state: 'idle' });
  }
}

export function stopAllVoice(): void {
  stopSpeaking();
  stopListening();
  updateSnapshot({ state: 'idle' });
}

export async function startListening(lang: AppLang = 'en'): Promise<{ ok: boolean; transcript?: string; error?: string }> {
  stopAllVoice();
  const bcp47 = APP_LANG_LABELS[lang].bcp47;
  updateSnapshot({ state: 'listening', source: 'wednesday', transcript: '', error: '' });

  // Web Speech API (Chrome, Edge, Safari, Android WebView when supported)
  const w = typeof window !== 'undefined' ? (window as unknown as Record<string, unknown>) : {};
  const RecCtor = (w.SpeechRecognition || w.webkitSpeechRecognition) as (new () => SpeechRecognitionInstance) | undefined;

  if (RecCtor && !window.AndroidBridge?.isSpeechRecognitionAvailable?.()) {
    return new Promise(resolve => {
      try {
        const rec = new RecCtor();
        activeRecognition = rec;
        rec.lang = bcp47;
        rec.interimResults = true;
        rec.maxAlternatives = 1;
        rec.continuous = false;
        let finalText = '';
        let resolved = false;
        let hardTimer: number | null = null;
        let endGraceTimer: number | null = null;

        const clearTimers = () => {
          if (hardTimer !== null) {
            window.clearTimeout(hardTimer);
            hardTimer = null;
          }
          if (endGraceTimer !== null) {
            window.clearTimeout(endGraceTimer);
            endGraceTimer = null;
          }
        };

        const finish = (res: { ok: boolean; transcript?: string; error?: string }) => {
          if (resolved) return;
          resolved = true;
          clearTimers();
          activeRecognition = null;
          updateSnapshot({ state: 'idle', error: res.error || '' });
          resolve(res);
        };

        // Guard against iOS WebKit speech recognition hanging without firing onend
        hardTimer = window.setTimeout(() => {
          try {
            rec.abort();
          } catch {}
          const captured = (finalText || snapshot.transcript).trim();
          if (captured) finish({ ok: true, transcript: captured });
          else finish({ ok: false, error: 'Voice listening timed out. Tap the mic or type your command.' });
        }, 20000);

        rec.onresult = ev => {
          let interim = '';
          for (let i = 0; i < ev.results.length; i++) {
            const r = ev.results[i];
            const txt = r[0]?.transcript || '';
            if (r.isFinal) finalText += `${txt} `;
            else interim += txt;
          }
          const combined = (finalText || interim).trim();
          updateSnapshot({ transcript: combined });
        };

        rec.onspeechend = () => {
          if (endGraceTimer !== null) window.clearTimeout(endGraceTimer);
          endGraceTimer = window.setTimeout(() => {
            if (resolved) return;
            try {
              rec.stop();
            } catch {}
            const captured = (finalText || snapshot.transcript).trim();
            if (captured) finish({ ok: true, transcript: captured });
            else finish({ ok: false, error: 'I did not catch any speech. Tap the waveform or type your request.' });
          }, 3500);
        };

        rec.onnomatch = () => {
          const captured = (finalText || snapshot.transcript).trim();
          if (captured) finish({ ok: true, transcript: captured });
          else finish({ ok: false, error: 'I did not catch that clearly. Please try again or type below.' });
        };

        rec.onerror = ev => {
          const code = ev.error || 'unknown';
          if (code === 'aborted') {
            finish({ ok: false, error: 'Listening stopped.' });
            return;
          }
          const msg =
            code === 'not-allowed' || code === 'service-not-allowed'
              ? 'Microphone permission was declined. You can type a command to Wednesday anytime.'
              : code === 'no-speech'
                ? 'I did not catch any speech. Tap the waveform or type your request.'
                : 'Speech recognition had trouble hearing. You can type your command below.';
          finish({ ok: false, error: msg });
        };

        rec.onend = () => {
          const clean = (finalText || snapshot.transcript).trim();
          if (clean) finish({ ok: true, transcript: clean });
          else finish({ ok: false, error: 'No speech captured.' });
        };

        rec.start();
      } catch {
        activeRecognition = null;
        updateSnapshot({ state: 'idle' });
        resolve({ ok: false, error: 'Voice input unavailable in this browser; type your command instead.' });
      }
    });
  }

  // Native Android SpeechRecognizer bridge
  if (window.AndroidBridge?.startVoiceListen) {
    try {
      const res = await callAndroidAsync<{ ok?: boolean; transcript?: string; error?: string }>(
        reqId => window.AndroidBridge?.startVoiceListen?.(reqId, bcp47),
        25000
      );
      updateSnapshot({ state: 'idle', transcript: res.transcript || '', error: res.error || '' });
      if (res.ok && res.transcript?.trim()) {
        return { ok: true, transcript: res.transcript.trim() };
      }
      return { ok: false, error: res.error || 'Could not capture voice input.' };
    } catch (e) {
      const msg = (e as Error).message || 'Voice input timed out.';
      updateSnapshot({ state: 'idle', error: msg });
      return { ok: false, error: msg };
    }
  }

  updateSnapshot({ state: 'idle', error: 'Voice listening is unavailable here; please type your command.' });
  return { ok: false, error: 'Voice listening is unavailable in this browser; please type your command.' };
}

/**
 * Expressive sentence-by-sentence storybook narrator with natural breath pauses
 * and gentle pitch/cadence variation on quoted dialogue.
 */
export async function speakStoryPassage(
  passage: string,
  options?: { lang?: AppLang; baseRate?: number; source?: string; onDone?: () => void }
): Promise<void> {
  stopSpeaking();
  unlockSpeechOnGesture();
  const token = ++poemPlaybackToken;
  const clean = normalizeForSpeech(passage);
  if (!clean) {
    options?.onDone?.();
    return;
  }
  const sentences = clean
    .split(/(?<=[.!?])\s+/)
    .map(s => s.trim())
    .filter(Boolean);

  for (let i = 0; i < sentences.length; i++) {
    if (token !== poemPlaybackToken) break;
    const line = sentences[i];
    const isQuoteOrExclaim = line.includes('“') || line.includes('"') || line.endsWith('!');
    const rate = (options?.baseRate ?? 0.91) * (isQuoteOrExclaim ? 0.97 : 1.0);
    const ok = await speakSingleUnitWithoutReset(line, token, {
      lang: options?.lang || 'en',
      rate,
      source: options?.source || 'kid-storybook',
    });
    if (!ok || token !== poemPlaybackToken) break;
    if (i + 1 < sentences.length) {
      await new Promise<void>(r => window.setTimeout(r, 380));
    }
  }
  if (token === poemPlaybackToken) {
    updateSnapshot({ state: 'idle' });
    options?.onDone?.();
  }
}

/**
 * Bimodal Vooks-style story narrator: speaks a passage using Wednesday's locked voice
 * while emitting real-time word indices (via onboundary + smooth fallback timer) for
 * synchronized ear-eye karaoke highlighting.
 */
export function speakStoryWithWordSync(
  displayText: string,
  options?: {
    lang?: AppLang;
    rate?: number;
    source?: string;
    onWordIndex?: (wordIdx: number) => void;
    onDone?: () => void;
  }
): () => void {
  const words = displayText.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    options?.onDone?.();
    return () => {};
  }

  stopSpeaking();
  unlockSpeechOnGesture();
  const token = ++poemPlaybackToken;
  const clean = normalizeForSpeech(displayText);
  const bcp47 = options?.lang ? APP_LANG_LABELS[options.lang].bcp47 : 'en-US';
  const rate = Math.max(0.75, Math.min(1.2, options?.rate ?? 0.91));
  const pitch = getPreferredVoicePitch();

  let wordIdx = 0;
  let gotBoundary = false;
  options?.onWordIndex?.(0);

  const msPerWord = Math.max(240, Math.round(370 / rate));
  const fallbackTimer = window.setInterval(() => {
    if (token !== poemPlaybackToken) {
      window.clearInterval(fallbackTimer);
      return;
    }
    if (!gotBoundary && wordIdx + 1 < words.length) {
      wordIdx += 1;
      options?.onWordIndex?.(wordIdx);
    }
  }, msPerWord);

  const cleanup = () => {
    window.clearInterval(fallbackTimer);
  };

  updateSnapshot({ state: 'speaking', source: options?.source || 'kid-storybook', error: '' });

  if (hasNativeAndroidTts() && window.AndroidBridge?.speakText) {
    const uttId = `vooks-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    androidTtsHandlers.set(uttId, {
      onEnd: () => {
        cleanup();
        if (token === poemPlaybackToken) {
          options?.onWordIndex?.(words.length - 1);
          updateSnapshot({ state: 'idle' });
          options?.onDone?.();
        }
      },
      onError: () => {
        cleanup();
        if (token === poemPlaybackToken) updateSnapshot({ state: 'idle' });
      },
    });
    try {
      if (window.AndroidBridge.speakText(uttId, clean, bcp47, rate, pitch, true)) {
        return () => {
          cleanup();
          stopSpeaking();
        };
      }
      androidTtsHandlers.delete(uttId);
    } catch {
      androidTtsHandlers.delete(uttId);
    }
  }

  if (hasSpeechSynthesisSupport()) {
    try {
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = bcp47;
      utter.rate = rate;
      utter.pitch = pitch;
      const v = pickWebVoice(bcp47, true);
      if (v) utter.voice = v;
      utter.onboundary = ev => {
        if (token !== poemPlaybackToken) return;
        if (typeof ev.charIndex === 'number') {
          gotBoundary = true;
          const prefix = clean.slice(0, ev.charIndex).trim();
          const approxIdx = prefix ? Math.min(words.length - 1, prefix.split(/\s+/).length) : 0;
          wordIdx = approxIdx;
          options?.onWordIndex?.(approxIdx);
        }
      };
      utter.onend = () => {
        cleanup();
        if (token === poemPlaybackToken) {
          options?.onWordIndex?.(words.length - 1);
          updateSnapshot({ state: 'idle' });
          options?.onDone?.();
        }
      };
      utter.onerror = () => {
        cleanup();
        if (token === poemPlaybackToken) updateSnapshot({ state: 'idle' });
      };
      window.speechSynthesis.speak(utter);
    } catch {
      cleanup();
    }
  }

  return () => {
    cleanup();
    stopSpeaking();
  };
}

// Mark VI Colossal (v6.1.0) — Non-breaking 3-Tier Gentleman Voice bridge
export { sharedGentlemanVoice, GentlemanVoiceServiceV61 } from './voice-service-v61';
export type { GentlemanVoiceProfile, AlfredStemKey, VoicePlaybackCallbacks } from './voice-service-v61';
