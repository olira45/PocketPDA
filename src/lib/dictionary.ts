import { toLocalDateIso } from './pda-db';
import { callStudyGemini } from './study-helper';

export interface LexicalDefinition {
  definition: string;
  example?: string;
}

export interface LexicalMeaning {
  partOfSpeech: string;
  definitions: LexicalDefinition[];
  synonyms: string[];
  antonyms: string[];
}

export interface LexicalEntry {
  word: string;
  phonetic?: string;
  meanings: LexicalMeaning[];
  relatedWords: string[];
  source: 'curated' | 'cache' | 'live';
  geminiNote?: string;
  fetchedAt: number;
}

export interface WordHistoryItem {
  word: string;
  partOfSpeech: string;
  summary: string;
  date: string;
  seenAt: number;
}

interface CuratedWord {
  word: string;
  phonetic: string;
  partOfSpeech: string;
  definition: string;
  example: string;
  synonyms: string[];
  antonyms?: string[];
}

const DICT_CACHE_KEY = 'pocket-library-dict-cache-v1';
const WORD_HISTORY_KEY = 'pocket-library-word-history-v1';

const WORD_BANK: CuratedWord[] = [
  {
    word: 'lucid',
    phonetic: '/ˈluːsɪd/',
    partOfSpeech: 'adjective',
    definition: 'Expressed clearly and easy to understand; mentally clear and coherent.',
    example: 'Her lucid explanation of the theorem clarified the whole chapter.',
    synonyms: ['clear', 'coherent', 'intelligible', 'articulate', 'limpid'],
    antonyms: ['obscure', 'muddled'],
  },
  {
    word: 'erudite',
    phonetic: '/ˈɛrjʊdaɪt/',
    partOfSpeech: 'adjective',
    definition: 'Having or showing great scholarly knowledge or learning.',
    example: 'The professor delivered an erudite lecture on classical rhetoric.',
    synonyms: ['scholarly', 'learned', 'knowledgeable', 'well-read', 'cultured'],
    antonyms: ['ignorant', 'uninformed'],
  },
  {
    word: 'sagacious',
    phonetic: '/səˈɡeɪʃəs/',
    partOfSpeech: 'adjective',
    definition: 'Having or showing keen mental discernment and sound practical judgment.',
    example: 'Choosing primary sources first proved to be a sagacious study strategy.',
    synonyms: ['wise', 'astute', 'discerning', 'perspicacious', 'prudent'],
    antonyms: ['foolish', 'short-sighted'],
  },
  {
    word: 'laconic',
    phonetic: '/ləˈkɒnɪk/',
    partOfSpeech: 'adjective',
    definition: 'Using very few words; brief and pithy in expression.',
    example: 'His laconic margin notes captured the argument in five words.',
    synonyms: ['concise', 'terse', 'succinct', 'pithy', 'economical'],
    antonyms: ['verbose', 'wordy'],
  },
  {
    word: 'synthesis',
    phonetic: '/ˈsɪnθəsɪs/',
    partOfSpeech: 'noun',
    definition: 'The combination of separate ideas, facts, or elements into a connected whole.',
    example: 'A strong essay offers a synthesis of evidence rather than isolated quotes.',
    synonyms: ['integration', 'amalgamation', 'fusion', 'combination', 'unification'],
    antonyms: ['separation', 'division'],
  },
  {
    word: 'corroborate',
    phonetic: '/kəˈrɒbəreɪt/',
    partOfSpeech: 'verb',
    definition: 'Confirm or give independent support to a statement, theory, or finding.',
    example: 'Two later studies corroborated the researcher’s initial measurements.',
    synonyms: ['confirm', 'verify', 'substantiate', 'validate', 'support'],
    antonyms: ['contradict', 'refute'],
  },
  {
    word: 'empirical',
    phonetic: '/ɪmˈpɪrɪkəl/',
    partOfSpeech: 'adjective',
    definition: 'Based on observation or experience rather than pure theory or logic.',
    example: 'They gathered empirical evidence from classroom trials.',
    synonyms: ['observed', 'experimental', 'factual', 'experiential', 'verifiable'],
    antonyms: ['theoretical', 'speculative'],
  },
  {
    word: 'perspicacious',
    phonetic: '/ˌpɜːspɪˈkeɪʃəs/',
    partOfSpeech: 'adjective',
    definition: 'Having a ready insight into and understanding of complex matters.',
    example: 'A perspicacious reader notices subtle shifts in the narrator’s tone.',
    synonyms: ['perceptive', 'shrewd', 'insightful', 'observant', 'sharp'],
    antonyms: ['unobservant', 'obtuse'],
  },
  {
    word: 'pragmatic',
    phonetic: '/præɡˈmætɪk/',
    partOfSpeech: 'adjective',
    definition: 'Dealing with things sensibly and realistically based on practical results.',
    example: 'She took a pragmatic approach to breaking the exam syllabus into daily blocks.',
    synonyms: ['practical', 'realistic', 'matter-of-fact', 'sensible', 'grounded'],
    antonyms: ['idealistic', 'impractical'],
  },
  {
    word: 'cogent',
    phonetic: '/ˈkəʊdʒənt/',
    partOfSpeech: 'adjective',
    definition: 'Clear, logical, and convincing in argument or presentation.',
    example: 'He wrote a cogent defense of renewable microgrids.',
    synonyms: ['compelling', 'persuasive', 'forceful', 'coherent', 'sound'],
    antonyms: ['weak', 'unconvincing'],
  },
  {
    word: 'nuance',
    phonetic: '/ˈnjuːɑːns/',
    partOfSpeech: 'noun',
    definition: 'A subtle difference in or shade of meaning, expression, or sound.',
    example: 'Reading the passage aloud revealed a nuance easy to miss in silence.',
    synonyms: ['subtlety', 'shade', 'distinction', 'refinement', 'gradation'],
  },
  {
    word: 'verisimilitude',
    phonetic: '/ˌvɛrɪsɪˈmɪlɪtjuːd/',
    partOfSpeech: 'noun',
    definition: 'The appearance of being true or real.',
    example: 'Careful historical detail lends verisimilitude to the novel.',
    synonyms: ['realism', 'authenticity', 'plausibility', 'credibility'],
  },
  {
    word: 'epistemology',
    phonetic: '/ɪˌpɪstɪˈmɒlədʒi/',
    partOfSpeech: 'noun',
    definition: 'The philosophical study of the nature, origin, and limits of human knowledge.',
    example: 'The seminar moved from ethics to questions of epistemology.',
    synonyms: ['theory of knowledge', 'philosophy', 'inquiry'],
  },
  {
    word: 'paradigm',
    phonetic: '/ˈpærədaɪm/',
    partOfSpeech: 'noun',
    definition: 'A typical example, pattern, or prevailing framework of thought.',
    example: 'Plate tectonics introduced a new paradigm in earth science.',
    synonyms: ['model', 'framework', 'archetype', 'pattern', 'standard'],
  },
  {
    word: 'juxtapose',
    phonetic: '/ˌdʒʌkstəˈpəʊz/',
    partOfSpeech: 'verb',
    definition: 'Place or deal with close together for contrasting effect.',
    example: 'The chapter juxtaposes medieval manuscripts with modern pocket readers.',
    synonyms: ['contrast', 'compare', 'collocate', 'set side by side'],
  },
  {
    word: 'disparate',
    phonetic: '/ˈdɪspərət/',
    partOfSpeech: 'adjective',
    definition: 'Essentially different in kind; not allowing direct comparison.',
    example: 'Her notebook unites disparate insights from biology and music.',
    synonyms: ['diverse', 'distinct', 'divergent', 'unrelated', 'contrasting'],
    antonyms: ['similar', 'homogeneous'],
  },
  {
    word: 'tenacious',
    phonetic: '/təˈneɪʃəs/',
    partOfSpeech: 'adjective',
    definition: 'Tending to keep a firm hold on something; persistent and determined.',
    example: 'Tenacious daily practice turned a tough language into a familiar one.',
    synonyms: ['persistent', 'resolute', 'determined', 'steadfast', 'persevering'],
    antonyms: ['irresolute', 'yielding'],
  },
  {
    word: 'equanimity',
    phonetic: '/ˌiːkwəˈnɪmɪti/',
    partOfSpeech: 'noun',
    definition: 'Mental calmness, composure, and evenness of temper, especially under stress.',
    example: 'He answered every oral exam question with quiet equanimity.',
    synonyms: ['composure', 'serenity', 'poise', 'calmness', 'aplomb'],
    antonyms: ['agitation', 'anxiety'],
  },
  {
    word: 'didactic',
    phonetic: '/daɪˈdæktɪk/',
    partOfSpeech: 'adjective',
    definition: 'Intended to teach or instruct, sometimes in a moralizing manner.',
    example: 'The fable carries a clear didactic purpose for young readers.',
    synonyms: ['instructive', 'educational', 'pedagogical', 'informative'],
  },
  {
    word: 'eclectic',
    phonetic: '/ɪˈklɛktɪk/',
    partOfSpeech: 'adjective',
    definition: 'Deriving ideas, style, or taste from a broad and diverse range of sources.',
    example: 'Her reading shelf holds an eclectic mix of poetry, physics, and cookbooks.',
    synonyms: ['diverse', 'wide-ranging', 'varied', 'broad', 'catholic'],
  },
  {
    word: 'fastidious',
    phonetic: '/fæˈstɪdiəs/',
    partOfSpeech: 'adjective',
    definition: 'Very attentive to and concerned about accuracy and detail.',
    example: 'He kept fastidious bibliographic notes for every quotation.',
    synonyms: ['meticulous', 'scrupulous', 'particular', 'exacting', 'thorough'],
    antonyms: ['careless', 'sloppy'],
  },
  {
    word: 'magnanimous',
    phonetic: '/mæɡˈnænɪməs/',
    partOfSpeech: 'adjective',
    definition: 'Generous or forgiving, especially toward a rival or someone less powerful.',
    example: 'She was magnanimous in sharing her lab notes with the whole study group.',
    synonyms: ['generous', 'noble', 'charitable', 'benevolent', 'gracious'],
    antonyms: ['petty', 'vindictive'],
  },
  {
    word: 'prolific',
    phonetic: '/prəˈlɪfɪk/',
    partOfSpeech: 'adjective',
    definition: 'Producing many works, results, or ideas abundantly.',
    example: 'A prolific essayist, she published three collections in four years.',
    synonyms: ['productive', 'abundant', 'fruitful', 'fertile', 'creative'],
    antonyms: ['barren', 'unproductive'],
  },
  {
    word: 'substantiate',
    phonetic: '/səbˈstænʃieɪt/',
    partOfSpeech: 'verb',
    definition: 'Provide evidence to support or prove the truth of a claim.',
    example: 'Be ready to substantiate each claim with page references.',
    synonyms: ['prove', 'validate', 'verify', 'back up', 'document'],
    antonyms: ['disprove', 'undermine'],
  },
  {
    word: 'tacit',
    phonetic: '/ˈtæsɪt/',
    partOfSpeech: 'adjective',
    definition: 'Understood or implied without being stated openly.',
    example: 'The silence in the library carried a tacit agreement to stay focused.',
    synonyms: ['implicit', 'unspoken', 'understood', 'implied', 'silent'],
    antonyms: ['explicit', 'stated'],
  },
  {
    word: 'ubiquitous',
    phonetic: '/juːˈbɪkwɪtəs/',
    partOfSpeech: 'adjective',
    definition: 'Present, appearing, or found everywhere.',
    example: 'Pocket notebooks were once ubiquitous among field naturalists.',
    synonyms: ['omnipresent', 'pervasive', 'universal', 'ever-present'],
    antonyms: ['rare', 'scarce'],
  },
  {
    word: 'alacrity',
    phonetic: '/əˈlækrɪti/',
    partOfSpeech: 'noun',
    definition: 'Brisk and cheerful readiness.',
    example: 'They accepted the reading challenge with alacrity.',
    synonyms: ['eagerness', 'readiness', 'enthusiasm', 'promptness', 'zeal'],
    antonyms: ['reluctance', 'apathy'],
  },
  {
    word: 'candid',
    phonetic: '/ˈkændɪd/',
    partOfSpeech: 'adjective',
    definition: 'Truthful and straightforward; frank.',
    example: 'A candid peer review helped improve the draft before submission.',
    synonyms: ['frank', 'open', 'honest', 'forthright', 'direct'],
    antonyms: ['evasive', 'guarded'],
  },
  {
    word: 'reconcile',
    phonetic: '/ˈrɛkənsaɪl/',
    partOfSpeech: 'verb',
    definition: 'Restore friendly relations or make two conflicting ideas consistent.',
    example: 'The appendix tries to reconcile two different historical timelines.',
    synonyms: ['harmonize', 'resolve', 'align', 'settle', 'mediate'],
  },
  {
    word: 'quixotic',
    phonetic: '/kwɪkˈsɒtɪk/',
    partOfSpeech: 'adjective',
    definition: 'Exceedingly idealistic; unrealistic and impractical.',
    example: 'Memorizing an entire encyclopedia in one weekend was a quixotic goal.',
    synonyms: ['idealistic', 'romantic', 'visionary', 'utopian', 'impractical'],
    antonyms: ['pragmatic', 'realistic'],
  },
];

function toCuratedEntry(item: CuratedWord, source: LexicalEntry['source'] = 'curated'): LexicalEntry {
  return {
    word: item.word,
    phonetic: item.phonetic,
    meanings: [
      {
        partOfSpeech: item.partOfSpeech,
        definitions: [{ definition: item.definition, example: item.example }],
        synonyms: item.synonyms,
        antonyms: item.antonyms || [],
      },
    ],
    relatedWords: item.synonyms,
    source,
    fetchedAt: Date.now(),
  };
}

function loadDictCache(): Record<string, LexicalEntry> {
  try {
    const raw = localStorage.getItem(DICT_CACHE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, LexicalEntry>) : {};
  } catch {
    return {};
  }
}

function saveDictCache(cache: Record<string, LexicalEntry>): void {
  try {
    const keys = Object.keys(cache);
    if (keys.length > 80) {
      keys
        .sort((a, b) => (cache[a].fetchedAt || 0) - (cache[b].fetchedAt || 0))
        .slice(0, keys.length - 80)
        .forEach(k => delete cache[k]);
    }
    localStorage.setItem(DICT_CACHE_KEY, JSON.stringify(cache));
  } catch {}
}

export function loadWordHistory(): WordHistoryItem[] {
  try {
    const raw = localStorage.getItem(WORD_HISTORY_KEY);
    return raw ? (JSON.parse(raw) as WordHistoryItem[]) : [];
  } catch {
    return [];
  }
}

export function recordWordHistory(entry: LexicalEntry, dateIso = toLocalDateIso()): WordHistoryItem[] {
  const firstMeaning = entry.meanings[0];
  const item: WordHistoryItem = {
    word: entry.word,
    partOfSpeech: firstMeaning?.partOfSpeech || '',
    summary: firstMeaning?.definitions[0]?.definition || '',
    date: dateIso,
    seenAt: Date.now(),
  };
  const existing = loadWordHistory().filter(
    h => !(h.word.toLowerCase() === item.word.toLowerCase() && h.date === item.date)
  );
  const next = [item, ...existing].slice(0, 40);
  try {
    localStorage.setItem(WORD_HISTORY_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function getWordOfTheDay(dateIso = toLocalDateIso()): LexicalEntry {
  const [y, m, d] = dateIso.split('-').map(Number);
  const dayNum = Math.floor(Date.UTC(y || 2026, (m || 1) - 1, d || 1) / 86400000);
  const idx = ((dayNum % WORD_BANK.length) + WORD_BANK.length) % WORD_BANK.length;
  const base = WORD_BANK[idx];
  const cache = loadDictCache();
  const cached = cache[base.word.toLowerCase()];
  const entry = cached ?? toCuratedEntry(base, 'curated');
  recordWordHistory(entry, dateIso);
  return entry;
}

export function getCachedWordsList(): string[] {
  return Object.keys(loadDictCache()).sort((a, b) => a.localeCompare(b));
}

async function fetchJsonWithTimeout<T>(url: string, ms = 8000): Promise<T> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`Status ${res.status}`);
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function lookupWord(rawWord: string): Promise<LexicalEntry> {
  const clean = rawWord.trim().toLowerCase().replace(/[^a-z'-]/g, '');
  if (!clean) throw new Error('Enter an English word to look up.');

  const cache = loadDictCache();
  if (cache[clean]) {
    const cached = { ...cache[clean], source: 'cache' as const };
    recordWordHistory(cached);
    return cached;
  }

  const curated = WORD_BANK.find(w => w.word.toLowerCase() === clean);

  try {
    const [dictRes, synRes] = await Promise.allSettled([
      fetchJsonWithTimeout<
        Array<{
          word?: string;
          phonetic?: string;
          phonetics?: Array<{ text?: string }>;
          meanings?: Array<{
            partOfSpeech?: string;
            definitions?: Array<{ definition?: string; example?: string; synonyms?: string[]; antonyms?: string[] }>;
            synonyms?: string[];
            antonyms?: string[];
          }>;
        }>
      >(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(clean)}`),
      fetchJsonWithTimeout<Array<{ word?: string }>>(
        `https://api.datamuse.com/words?rel_syn=${encodeURIComponent(clean)}&max=14`
      ),
    ]);

    const datamuseSyns =
      synRes.status === 'fulfilled'
        ? synRes.value.map(x => x.word || '').filter(Boolean)
        : [];

    if (dictRes.status === 'fulfilled' && Array.isArray(dictRes.value) && dictRes.value.length > 0) {
      const first = dictRes.value[0];
      const phonetic =
        first.phonetic || first.phonetics?.find(p => p.text)?.text || curated?.phonetic;
      const meanings: LexicalMeaning[] = (first.meanings || []).map(m => {
        const defs = (m.definitions || [])
          .filter(d => d.definition)
          .slice(0, 4)
          .map(d => ({ definition: d.definition!, example: d.example }));
        const synSet = new Set<string>(m.synonyms || []);
        (m.definitions || []).forEach(d => d.synonyms?.forEach(s => synSet.add(s)));
        const antSet = new Set<string>(m.antonyms || []);
        (m.definitions || []).forEach(d => d.antonyms?.forEach(a => antSet.add(a)));
        return {
          partOfSpeech: m.partOfSpeech || 'word',
          definitions: defs,
          synonyms: Array.from(synSet).slice(0, 12),
          antonyms: Array.from(antSet).slice(0, 8),
        };
      });

      const relSet = new Set<string>(datamuseSyns);
      meanings.forEach(m => m.synonyms.forEach(s => relSet.add(s)));

      const entry: LexicalEntry = {
        word: first.word || clean,
        phonetic,
        meanings,
        relatedWords: Array.from(relSet).slice(0, 16),
        source: 'live',
        fetchedAt: Date.now(),
      };
      cache[clean] = entry;
      saveDictCache(cache);
      recordWordHistory(entry);
      return entry;
    }

    if (datamuseSyns.length > 0 && curated) {
      const base = toCuratedEntry(curated, 'live');
      base.relatedWords = Array.from(new Set([...base.relatedWords, ...datamuseSyns])).slice(0, 16);
      cache[clean] = base;
      saveDictCache(cache);
      recordWordHistory(base);
      return base;
    }
  } catch {}

  if (curated) {
    const entry = toCuratedEntry(curated, 'curated');
    cache[clean] = entry;
    saveDictCache(cache);
    recordWordHistory(entry);
    return entry;
  }

  throw new Error(`Could not find "${clean}" offline or online. Try another word or check your connection.`);
}

export async function enrichEntryWithGemini(entry: LexicalEntry, apiKey: string): Promise<LexicalEntry> {
  const prompt = `Provide concise college-desk dictionary enrichment for the word "${entry.word}":
1. Nuance & tone (when to use it vs similar synonyms)
2. Quick etymology / memory hook
3. One memorable study sentence
Keep it under 90 words.`;
  const geminiNote = await callStudyGemini(apiKey, prompt);
  const updated: LexicalEntry = { ...entry, geminiNote, fetchedAt: Date.now() };
  const cache = loadDictCache();
  cache[entry.word.toLowerCase()] = updated;
  saveDictCache(cache);
  return updated;
}

export function formatLexicalNoteBody(entry: LexicalEntry): string {
  const lines: string[] = [];
  lines.push(`${entry.word}${entry.phonetic ? ` ${entry.phonetic}` : ''}`);
  entry.meanings.forEach(m => {
    lines.push(`\n[${m.partOfSpeech}]`);
    m.definitions.slice(0, 3).forEach((d, idx) => {
      lines.push(`${idx + 1}. ${d.definition}`);
      if (d.example) lines.push(`   Example: "${d.example}"`);
    });
    if (m.synonyms.length > 0) {
      lines.push(`Synonyms: ${m.synonyms.join(', ')}`);
    }
    if (m.antonyms.length > 0) {
      lines.push(`Antonyms: ${m.antonyms.join(', ')}`);
    }
  });
  if (entry.relatedWords.length > 0) {
    lines.push(`\nThesaurus / Related: ${entry.relatedWords.join(', ')}`);
  }
  if (entry.geminiNote) {
    lines.push(`\nStudy Nuance:\n${entry.geminiNote}`);
  }
  return lines.join('\n').trim();
}
