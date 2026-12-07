import { APP_LANG_LABELS, type AppLang } from './i18n';
import { lookupOfflineLexiconPack } from './offline-packs';
import { loadGeminiApiKey, loadStudyPrefs, toLocalDateIso } from './pda-db';
import { callStudyGemini } from './study-helper';
import { speakWord } from './voice-service';
import { lemmatizeWord } from './wednesday-offline-nlp';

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
  lang: AppLang;
  phonetic?: string;
  meanings: LexicalMeaning[];
  relatedWords: string[];
  source: 'curated' | 'cache' | 'live';
  geminiNote?: string;
  fetchedAt: number;
}

export interface WordHistoryItem {
  word: string;
  lang: AppLang;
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

const DICT_CACHE_KEY = 'pocket-library-dict-cache-v2';
const WORD_HISTORY_KEY = 'pocket-library-word-history-v2';

const EN_BANK: CuratedWord[] = [
  { word: 'lucid', phonetic: '/ˈluːsɪd/', partOfSpeech: 'adjective', definition: 'Expressed clearly and easy to understand; mentally clear and coherent.', example: 'Her lucid explanation of the theorem clarified the whole chapter.', synonyms: ['clear', 'coherent', 'intelligible', 'articulate', 'limpid'], antonyms: ['obscure', 'muddled'] },
  { word: 'erudite', phonetic: '/ˈɛrjʊdaɪt/', partOfSpeech: 'adjective', definition: 'Having or showing great scholarly knowledge or learning.', example: 'The professor delivered an erudite lecture on classical rhetoric.', synonyms: ['scholarly', 'learned', 'knowledgeable', 'well-read', 'cultured'], antonyms: ['ignorant', 'uninformed'] },
  { word: 'sagacious', phonetic: '/səˈɡeɪʃəs/', partOfSpeech: 'adjective', definition: 'Having or showing keen mental discernment and sound practical judgment.', example: 'Choosing primary sources first proved to be a sagacious study strategy.', synonyms: ['wise', 'astute', 'discerning', 'perspicacious', 'prudent'], antonyms: ['foolish', 'short-sighted'] },
  { word: 'laconic', phonetic: '/ləˈkɒnɪk/', partOfSpeech: 'adjective', definition: 'Using very few words; brief and pithy in expression.', example: 'His laconic margin notes captured the argument in five words.', synonyms: ['concise', 'terse', 'succinct', 'pithy', 'economical'], antonyms: ['verbose', 'wordy'] },
  { word: 'synthesis', phonetic: '/ˈsɪnθəsɪs/', partOfSpeech: 'noun', definition: 'The combination of separate ideas, facts, or elements into a connected whole.', example: 'A strong essay offers a synthesis of evidence rather than isolated quotes.', synonyms: ['integration', 'amalgamation', 'fusion', 'combination', 'unification'], antonyms: ['separation', 'division'] },
  { word: 'corroborate', phonetic: '/kəˈrɒbəreɪt/', partOfSpeech: 'verb', definition: 'Confirm or give independent support to a statement, theory, or finding.', example: 'Two later studies corroborated the researcher’s initial measurements.', synonyms: ['confirm', 'verify', 'substantiate', 'validate', 'support'], antonyms: ['contradict', 'refute'] },
  { word: 'empirical', phonetic: '/ɪmˈpɪrɪkəl/', partOfSpeech: 'adjective', definition: 'Based on observation or experience rather than pure theory or logic.', example: 'They gathered empirical evidence from classroom trials.', synonyms: ['observed', 'experimental', 'factual', 'experiential', 'verifiable'], antonyms: ['theoretical', 'speculative'] },
  { word: 'perspicacious', phonetic: '/ˌpɜːspɪˈkeɪʃəs/', partOfSpeech: 'adjective', definition: 'Having a ready insight into and understanding of complex matters.', example: 'A perspicacious reader notices subtle shifts in the narrator’s tone.', synonyms: ['perceptive', 'shrewd', 'insightful', 'observant', 'sharp'], antonyms: ['unobservant', 'obtuse'] },
  { word: 'pragmatic', phonetic: '/præɡˈmætɪk/', partOfSpeech: 'adjective', definition: 'Dealing with things sensibly and realistically based on practical results.', example: 'She took a pragmatic approach to breaking the exam syllabus into daily blocks.', synonyms: ['practical', 'realistic', 'matter-of-fact', 'sensible', 'grounded'], antonyms: ['idealistic', 'impractical'] },
  { word: 'cogent', phonetic: '/ˈkəʊdʒənt/', partOfSpeech: 'adjective', definition: 'Clear, logical, and convincing in argument or presentation.', example: 'He wrote a cogent defense of renewable microgrids.', synonyms: ['compelling', 'persuasive', 'forceful', 'coherent', 'sound'], antonyms: ['weak', 'unconvincing'] },
  { word: 'nuance', phonetic: '/ˈnjuːɑːns/', partOfSpeech: 'noun', definition: 'A subtle difference in or shade of meaning, expression, or sound.', example: 'Reading the passage aloud revealed a nuance easy to miss in silence.', synonyms: ['subtlety', 'shade', 'distinction', 'refinement', 'gradation'] },
  { word: 'verisimilitude', phonetic: '/ˌvɛrɪsɪˈmɪlɪtjuːd/', partOfSpeech: 'noun', definition: 'The appearance of being true or real.', example: 'Careful historical detail lends verisimilitude to the novel.', synonyms: ['realism', 'authenticity', 'plausibility', 'credibility'] },
  { word: 'epistemology', phonetic: '/ɪˌpɪstɪˈmɒlədʒi/', partOfSpeech: 'noun', definition: 'The philosophical study of the nature, origin, and limits of human knowledge.', example: 'The seminar moved from ethics to questions of epistemology.', synonyms: ['theory of knowledge', 'philosophy', 'inquiry'] },
  { word: 'paradigm', phonetic: '/ˈpærədaɪm/', partOfSpeech: 'noun', definition: 'A typical example, pattern, or prevailing framework of thought.', example: 'Plate tectonics introduced a new paradigm in earth science.', synonyms: ['model', 'framework', 'archetype', 'pattern', 'standard'] },
  { word: 'juxtapose', phonetic: '/ˌdʒʌkstəˈpəʊz/', partOfSpeech: 'verb', definition: 'Place or deal with close together for contrasting effect.', example: 'The chapter juxtaposes medieval manuscripts with modern pocket readers.', synonyms: ['contrast', 'compare', 'collocate', 'set side by side'] },
  { word: 'tenacious', phonetic: '/təˈneɪʃəs/', partOfSpeech: 'adjective', definition: 'Tending to keep a firm hold on something; persistent and determined.', example: 'Tenacious daily practice turned a tough language into a familiar one.', synonyms: ['persistent', 'resolute', 'determined', 'steadfast', 'persevering'], antonyms: ['irresolute', 'yielding'] },
  { word: 'equanimity', phonetic: '/ˌiːkwəˈnɪmɪti/', partOfSpeech: 'noun', definition: 'Mental calmness, composure, and evenness of temper, especially under stress.', example: 'He answered every oral exam question with quiet equanimity.', synonyms: ['composure', 'serenity', 'poise', 'calmness', 'aplomb'], antonyms: ['agitation', 'anxiety'] },
  { word: 'fastidious', phonetic: '/fæˈstɪdiəs/', partOfSpeech: 'adjective', definition: 'Very attentive to and concerned about accuracy and detail.', example: 'He kept fastidious bibliographic notes for every quotation.', synonyms: ['meticulous', 'scrupulous', 'particular', 'exacting', 'thorough'], antonyms: ['careless', 'sloppy'] },
  { word: 'substantiate', phonetic: '/səbˈstænʃieɪt/', partOfSpeech: 'verb', definition: 'Provide evidence to support or prove the truth of a claim.', example: 'Be ready to substantiate each claim with page references.', synonyms: ['prove', 'validate', 'verify', 'back up', 'document'], antonyms: ['disprove', 'undermine'] },
  { word: 'candid', phonetic: '/ˈkændɪd/', partOfSpeech: 'adjective', definition: 'Truthful and straightforward; frank.', example: 'A candid peer review helped improve the draft before submission.', synonyms: ['frank', 'open', 'honest', 'forthright', 'direct'], antonyms: ['evasive', 'guarded'] },
];

const ES_BANK: CuratedWord[] = [
  { word: 'lúcido', phonetic: '/ˈlu.si.ðo/', partOfSpeech: 'adjetivo', definition: 'Claro en el razonamiento o en la expresión; fácil de comprender.', example: 'Escribió un resumen lúcido sobre las ideas principales del capítulo.', synonyms: ['claro', 'perspicaz', 'coherente', 'inteligible'], antonyms: ['confuso', 'oscuro'] },
  { word: 'erudito', phonetic: '/e.ɾuˈði.to/', partOfSpeech: 'adjetivo', definition: 'Que posee y demuestra profundos conocimientos en letras, ciencias o historia.', example: 'Su comentario erudito enriqueció todo el seminario.', synonyms: ['docto', 'sabio', 'instruido', 'leído'], antonyms: ['ignorante', 'lego'] },
  { word: 'síntesis', phonetic: '/ˈsin.te.sis/', partOfSpeech: 'sustantivo', definition: 'Composición de un todo por la reunión de sus partes o ideas esenciales.', example: 'La conclusión ofrece una síntesis clara de los tres capítulos.', synonyms: ['resumen', 'compendio', 'integración', 'sinopsis'], antonyms: ['análisis', 'desglose'] },
  { word: 'corroborar', phonetic: '/ko.ro.βoˈɾaɾ/', partOfSpeech: 'verbo', definition: 'Dar mayor fuerza o confirmación a una afirmación o teoría con datos o pruebas.', example: 'Los nuevos experimentos corroboraron la hipótesis inicial.', synonyms: ['confirmar', 'ratificar', 'validar', 'comprobar'], antonyms: ['refutar', 'desmentir'] },
  { word: 'matiz', phonetic: '/maˈtis/', partOfSpeech: 'sustantivo', definition: 'Diferencia sutil en el significado, el tono o el color de algo.', example: 'Leer en voz alta ayuda a notar cada matiz del texto.', synonyms: ['sutileza', 'grado', 'tono', 'detalle'] },
  { word: 'pragmático', phonetic: '/pɾaɣˈma.ti.ko/', partOfSpeech: 'adjetivo', definition: 'Que prioriza la utilidad práctica y los resultados reales por encima de la teoría abstracta.', example: 'Adoptó un método pragmático para estudiar treinta minutos diarios.', synonyms: ['práctico', 'realista', 'funcional', 'objetivo'], antonyms: ['utópico', 'impráctico'] },
  { word: 'tenaz', phonetic: '/teˈnas/', partOfSpeech: 'adjetivo', definition: 'Que se mantiene firme y constante en un propósito o esfuerzo.', example: 'Su práctica tenaz dio fruto al final del semestre.', synonyms: ['perseverante', 'constante', 'firme', 'resuelto'], antonyms: ['inconstante', 'débil'] },
  { word: 'elocuente', phonetic: '/e.loˈkwen.te/', partOfSpeech: 'adjetivo', definition: 'Que habla o escribe con fluidez, claridad y capacidad de persuadir.', example: 'Presentó una defensa elocuente de su proyecto.', synonyms: ['expresivo', 'persuasivo', 'convincente', 'fluido'], antonyms: ['inexpresivo', 'parco'] },
  { word: 'ecuanimidad', phonetic: '/e.kwa.ni.miˈðað/', partOfSpeech: 'sustantivo', definition: 'Serenidad e imparcialidad de ánimo ante situaciones difíciles.', example: 'Respondió cada pregunta del examen oral con ecuanimidad.', synonyms: ['serenidad', 'templanza', 'calma', 'equilibrio'], antonyms: ['nerviosismo', 'alteración'] },
  { word: 'conciso', phonetic: '/konˈsi.so/', partOfSpeech: 'adjetivo', definition: 'Que expresa las ideas con brevedad y exactitud, sin rodeos.', example: 'Sus apuntes concisos cabían en una sola tarjeta.', synonyms: ['breve', 'sucinto', 'preciso', 'lacónico'], antonyms: ['prolijo', 'extenso'] },
  { word: 'empírico', phonetic: '/emˈpi.ɾi.ko/', partOfSpeech: 'adjetivo', definition: 'Basado en la experiencia y la observación directa.', example: 'Reunieron evidencia empírica en el laboratorio.', synonyms: ['experimental', 'observacional', 'práctico', 'comprobable'], antonyms: ['teórico', 'especulativo'] },
  { word: 'paradigma', phonetic: '/pa.ɾaˈðiɣ.ma/', partOfSpeech: 'sustantivo', definition: 'Modelo, patrón o marco de referencia dominante en una disciplina.', example: 'Ese descubrimiento cambió el paradigma científico de su época.', synonyms: ['modelo', 'ejemplo', 'patrón', 'marco'] },
  { word: 'verosímil', phonetic: '/be.ɾoˈsi.mil/', partOfSpeech: 'adjetivo', definition: 'Que tiene apariencia de verdadero o resulta creíble.', example: 'La novela logra un relato verosímil gracias a su investigación histórica.', synonyms: ['creíble', 'plausible', 'probable', 'realista'], antonyms: ['inverosímil', 'increíble'] },
  { word: 'dilucidar', phonetic: '/di.lu.siˈðaɾ/', partOfSpeech: 'verbo', definition: 'Aclarar y explicar un asunto complejo o dudoso.', example: 'El debate permitió dilucidar las causas del conflicto.', synonyms: ['aclarar', 'esclarecer', 'explicar', 'despejar'], antonyms: ['oscurecer', 'confundir'] },
  { word: 'prolífico', phonetic: '/pɾoˈli.fi.ko/', partOfSpeech: 'adjetivo', definition: 'Que produce obras, ideas o resultados en abundancia.', example: 'Fue una autora prolífica de ensayos y relatos.', synonyms: ['fecundo', 'productivo', 'abundante', 'fértil'], antonyms: ['estéril', 'improductivo'] },
];

const FR_BANK: CuratedWord[] = [
  { word: 'lucide', phonetic: '/ly.sid/', partOfSpeech: 'adjectif', definition: 'Qui voit et exprime les choses avec clarté, justesse et pénétration.', example: 'Son analyse lucide a éclairé tout le chapitre.', synonyms: ['clair', 'clairvoyant', 'perspicace', 'net'], antonyms: ['confus', 'aveugle'] },
  { word: 'érudit', phonetic: '/e.ʁy.di/', partOfSpeech: 'adjectif', definition: 'Qui possède un savoir vaste, approfondi et méthodique.', example: 'Le conférencier a proposé une lecture érudite du manuscrit.', synonyms: ['savant', 'instruit', 'lettré', 'cultivé'], antonyms: ['ignorant', 'inculte'] },
  { word: 'synthèse', phonetic: '/sɛ̃.tɛz/', partOfSpeech: 'nom', definition: 'Réunion d’éléments ou d’idées distinctes en un ensemble cohérent.', example: 'Une bonne dissertation offre une synthèse rigoureuse des sources.', synonyms: ['résumé', 'intégration', 'aperçu', 'bilan'], antonyms: ['analyse', 'dissociation'] },
  { word: 'corroborer', phonetic: '/kɔ.ʁɔ.bɔ.ʁe/', partOfSpeech: 'verbe', definition: 'Appuyer une affirmation ou une hypothèse par de nouvelles preuves.', example: 'Ces résultats corroborent les observations précédentes.', synonyms: ['confirmer', 'valider', 'attester', 'étayer'], antonyms: ['infirmer', 'contredire'] },
  { word: 'nuance', phonetic: '/ny.ɑ̃s/', partOfSpeech: 'nom', definition: 'Différence subtile et délicate dans le sens, le ton ou la couleur.', example: 'La lecture à voix haute révèle chaque nuance du texte.', synonyms: ['subtilité', 'finesse', 'variation', 'teinte'] },
  { word: 'pragmatique', phonetic: '/pʁaɡ.ma.tik/', partOfSpeech: 'adjectif', definition: 'Qui privilégie l’action concrète et l’efficacité pratique.', example: 'Elle suit un plan d’étude pragmatique avant les examens.', synonyms: ['pratique', 'réaliste', 'concret', 'avisé'], antonyms: ['utopique', 'théorique'] },
  { word: 'tenace', phonetic: '/tə.nas/', partOfSpeech: 'adjectif', definition: 'Qui persévère avec fermeté et constance dans son effort.', example: 'Une pratique tenace permet de maîtriser une langue étrangère.', synonyms: ['persévérant', 'obstiné', 'résolu', 'constant'], antonyms: ['versatile', 'faible'] },
  { word: 'éloquent', phonetic: '/e.lɔ.kɑ̃/', partOfSpeech: 'adjectif', definition: 'Qui s’exprime avec aisance, force et pouvoir de conviction.', example: 'Son exposé éloquent a captivé l’auditoire.', synonyms: ['expressif', 'convaincant', 'persuasif', 'disert'], antonyms: ['laconique', 'terne'] },
  { word: 'concis', phonetic: '/kɔ̃.si/', partOfSpeech: 'adjectif', definition: 'Qui exprime beaucoup d’idées en peu de mots, avec netteté.', example: 'Des notes concises facilitent la révision rapide.', synonyms: ['bref', 'succinct', 'laconique', 'sobre'], antonyms: ['verbeux', 'prolixe'] },
  { word: 'empirique', phonetic: '/ɑ̃.pi.ʁik/', partOfSpeech: 'adjectif', definition: 'Qui s’appuie uniquement sur l’expérience et l’observation.', example: 'L’étude repose sur des données empiriques solides.', synonyms: ['expérimental', 'observé', 'pratique', 'concret'], antonyms: ['théorique', 'spéculatif'] },
  { word: 'paradigme', phonetic: '/pa.ʁa.diɡm/', partOfSpeech: 'nom', definition: 'Modèle de référence ou cadre de pensée dominant.', example: 'Cette découverte a transformé le paradigme scientifique.', synonyms: ['modèle', 'référence', 'schéma', 'archétype'] },
  { word: 'vraisemblable', phonetic: '/vʁɛ.sɑ̃.blabl/', partOfSpeech: 'adjectif', definition: 'Qui paraît vrai, plausible ou crédible.', example: 'Cette hypothèse semble tout à fait vraisemblable.', synonyms: ['plausible', 'crédible', 'probable', 'réaliste'], antonyms: ['invraisemblable', 'improbable'] },
  { word: 'élucider', phonetic: '/e.ly.si.de/', partOfSpeech: 'verbe', definition: 'Rendre clair un problème complexe ou mystérieux.', example: 'Ce schéma aide à élucider le mécanisme de la réaction.', synonyms: ['éclaircir', 'expliquer', 'résoudre', 'démêler'], antonyms: ['embrouiller', 'obscurcir'] },
  { word: 'prolifique', phonetic: '/pʁɔ.li.fik/', partOfSpeech: 'adjectif', definition: 'Qui produit en abondance des œuvres ou des idées.', example: 'C’était une chercheuse prolifique dans son domaine.', synonyms: ['fécond', 'abondant', 'productif', 'fertile'], antonyms: ['stérile', 'improductif'] },
  { word: 'sérénité', phonetic: '/se.ʁe.ni.te/', partOfSpeech: 'nom', definition: 'État de calme intérieur, d’équilibre et de tranquillité d’esprit.', example: 'Il a abordé l’épreuve orale avec sérénité.', synonyms: ['calme', 'quiétude', 'sang-froid', 'paix'], antonyms: ['agitation', 'inquiétude'] },
];

const WORD_BANK_BY_LANG: Record<AppLang, CuratedWord[]> = {
  en: EN_BANK,
  es: ES_BANK,
  fr: FR_BANK,
};

function toCuratedEntry(item: CuratedWord, lang: AppLang, source: LexicalEntry['source'] = 'curated'): LexicalEntry {
  return {
    word: item.word,
    lang,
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
    if (keys.length > 100) {
      keys
        .sort((a, b) => (cache[a].fetchedAt || 0) - (cache[b].fetchedAt || 0))
        .slice(0, keys.length - 100)
        .forEach(k => delete cache[k]);
    }
    localStorage.setItem(DICT_CACHE_KEY, JSON.stringify(cache));
  } catch {}
}

export function loadWordHistory(langFilter?: AppLang): WordHistoryItem[] {
  try {
    const raw = localStorage.getItem(WORD_HISTORY_KEY);
    const list = raw ? (JSON.parse(raw) as WordHistoryItem[]) : [];
    return langFilter ? list.filter(i => i.lang === langFilter) : list;
  } catch {
    return [];
  }
}

export function recordWordHistory(entry: LexicalEntry, dateIso = toLocalDateIso()): WordHistoryItem[] {
  const firstMeaning = entry.meanings[0];
  const item: WordHistoryItem = {
    word: entry.word,
    lang: entry.lang,
    partOfSpeech: firstMeaning?.partOfSpeech || '',
    summary: firstMeaning?.definitions[0]?.definition || '',
    date: dateIso,
    seenAt: Date.now(),
  };
  const existing = loadWordHistory().filter(
    h => !(h.word.toLowerCase() === item.word.toLowerCase() && h.lang === item.lang && h.date === item.date)
  );
  const next = [item, ...existing].slice(0, 60);
  try {
    localStorage.setItem(WORD_HISTORY_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function getWordOfTheDay(dateIso = toLocalDateIso(), lang: AppLang = 'en'): LexicalEntry {
  const bank = WORD_BANK_BY_LANG[lang] || EN_BANK;
  const [y, m, d] = dateIso.split('-').map(Number);
  const dayNum = Math.floor(Date.UTC(y || 2026, (m || 1) - 1, d || 1) / 86400000);
  const idx = ((dayNum % bank.length) + bank.length) % bank.length;
  const base = bank[idx];
  const cache = loadDictCache();
  const cached = cache[`${lang}:${base.word.toLowerCase()}`];
  const entry = cached ?? toCuratedEntry(base, lang, 'curated');
  recordWordHistory(entry, dateIso);
  return entry;
}

export function pronounceWord(word: string, lang: AppLang, rate = 1): boolean {
  return speakWord(word, lang, rate);
}

function foldAccents(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function stripHtmlTags(raw: string): string {
  return raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

const CROSS_EQUIVALENTS: Record<string, { es?: string; fr?: string }> = {
  paradigm: { es: 'paradigma', fr: 'paradigme' },
  synthesis: { es: 'síntesis', fr: 'synthèse' },
  lucid: { es: 'lúcido', fr: 'lucide' },
  erudite: { es: 'erudito', fr: 'érudit' },
  corroborate: { es: 'corroborar', fr: 'corroborer' },
  nuance: { es: 'matiz', fr: 'nuance' },
  pragmatic: { es: 'pragmático', fr: 'pragmatique' },
  tenacious: { es: 'tenaz', fr: 'tenace' },
  eloquent: { es: 'elocuente', fr: 'éloquent' },
  concise: { es: 'conciso', fr: 'concis' },
  empirical: { es: 'empírico', fr: 'empirique' },
  equanimity: { es: 'ecuanimidad', fr: 'sérénité' },
  verisimilitude: { es: 'verosímil', fr: 'vraisemblable' },
  prolific: { es: 'prolífico', fr: 'prolifique' },
  elucidate: { es: 'dilucidar', fr: 'élucider' },
};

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

async function lookupWiktionaryNative(clean: string, lang: 'es' | 'fr'): Promise<LexicalEntry | null> {
  try {
    const url = `https://${lang}.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(clean)}`;
    const data = await fetchJsonWithTimeout<
      Record<
        string,
        Array<{
          partOfSpeech?: string;
          language?: string;
          definitions?: Array<{ definition?: string; examples?: string[] }>;
        }>
      >
    >(url, 7000);
    const sections = data[lang] || Object.values(data).find(arr => Array.isArray(arr) && arr[0]?.language?.toLowerCase().startsWith(lang === 'es' ? 'esp' : 'fran'));
    if (!Array.isArray(sections) || sections.length === 0) return null;
    const meanings: LexicalMeaning[] = sections
      .map(sec => ({
        partOfSpeech: sec.partOfSpeech || (lang === 'es' ? 'término' : 'mot'),
        definitions: (sec.definitions || [])
          .map(d => ({
            definition: stripHtmlTags(d.definition || ''),
            example: d.examples?.[0] ? stripHtmlTags(d.examples[0]) : undefined,
          }))
          .filter(d => d.definition)
          .slice(0, 4),
        synonyms: [],
        antonyms: [],
      }))
      .filter(m => m.definitions.length > 0);
    if (meanings.length === 0) return null;
    return {
      word: clean,
      lang,
      meanings,
      relatedWords: [],
      source: 'live',
      fetchedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

async function lookupWithGeminiNative(word: string, lang: AppLang, apiKey: string, isTranslateMode = false): Promise<LexicalEntry | null> {
  const langName = APP_LANG_LABELS[lang].name;
  const prompt = isTranslateMode
    ? `Translate or find the exact ${langName} equivalent for "${word}". Return ONLY valid JSON (no markdown fences) in this shape:
{"word":"<equivalent word in ${langName}>","phonetic":"<IPA or brief guide>","partOfSpeech":"<part of speech in ${langName}>","definition":"<clear definition in ${langName} plus English gloss if helpful>","example":"<natural practice sentence in ${langName}>","synonyms":["<syn1>","<syn2>","<syn3>","<syn4>"],"antonyms":["<ant1>","<ant2>"],"note":"<1-sentence usage or translation note>"}`
    : `Provide a native ${langName} dictionary & thesaurus entry for "${word}" ONLY if it is a valid word in ${langName} (or if it is an English word, return {"notNative":true,"equivalent":"<${langName} equivalent>"}). Return ONLY valid JSON (no markdown fences) in this shape:
{"word":"<headword in ${langName}>","phonetic":"<IPA>","partOfSpeech":"<in ${langName}>","definition":"<definition in ${langName}>","example":"<example sentence in ${langName}>","synonyms":["<syn1>","<syn2>","<syn3>","<syn4>"],"antonyms":["<ant1>","<ant2>"]}`;

  try {
    const raw = await callStudyGemini(apiKey, prompt);
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned) as {
      notNative?: boolean;
      equivalent?: string;
      word?: string;
      phonetic?: string;
      partOfSpeech?: string;
      definition?: string;
      example?: string;
      synonyms?: string[];
      antonyms?: string[];
      note?: string;
    };
    if (parsed.notNative) return null;
    if (!parsed.word || !parsed.definition) return null;
    return {
      word: parsed.word,
      lang,
      phonetic: parsed.phonetic,
      meanings: [
        {
          partOfSpeech: parsed.partOfSpeech || 'word',
          definitions: [{ definition: parsed.definition, example: parsed.example }],
          synonyms: Array.isArray(parsed.synonyms) ? parsed.synonyms.slice(0, 8) : [],
          antonyms: Array.isArray(parsed.antonyms) ? parsed.antonyms.slice(0, 6) : [],
        },
      ],
      relatedWords: Array.isArray(parsed.synonyms) ? parsed.synonyms.slice(0, 12) : [],
      source: 'live',
      geminiNote: parsed.note,
      fetchedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

export function lookupWordOffline(rawWord: string, lang: AppLang = 'en'): LexicalEntry | null {
  const clean = rawWord.trim().toLowerCase().replace(/[^\p{L}'-]/gu, '');
  if (!clean) return null;
  const cacheKey = `${lang}:${clean}`;
  const cache = loadDictCache();
  if (cache[cacheKey]) {
    return { ...cache[cacheKey], source: 'cache' as const };
  }
  const bank = WORD_BANK_BY_LANG[lang] || EN_BANK;
  for (const cand of lemmatizeWord(clean)) {
    if (cache[`${lang}:${cand}`]) {
      return { ...cache[`${lang}:${cand}`], source: 'cache' as const };
    }
    const curated =
      bank.find(w => w.word.toLowerCase() === cand) ||
      bank.find(w => foldAccents(w.word) === foldAccents(cand));
    if (curated) return toCuratedEntry(curated, lang, 'curated');
  }
  return null;
}

export async function lookupWordOfflineAsync(rawWord: string, lang: AppLang = 'en'): Promise<LexicalEntry | null> {
  const syncHit = lookupWordOffline(rawWord, lang);
  if (syncHit) return syncHit;
  const clean = rawWord.trim().toLowerCase().replace(/[^\p{L}'-]/gu, '');
  if (!clean) return null;
  for (const cand of lemmatizeWord(clean)) {
    const vaultHit = await lookupOfflineLexiconPack(cand, lang);
    if (vaultHit) {
      return {
        word: vaultHit.w,
        lang: vaultHit.l,
        meanings: [
          {
            partOfSpeech: vaultHit.p || 'word',
            definitions: [{ definition: vaultHit.d }],
            synonyms: vaultHit.s || [],
            antonyms: [],
          },
        ],
        relatedWords: vaultHit.s || [],
        source: 'curated',
        geminiNote: vaultHit.g,
        fetchedAt: Date.now(),
      };
    }
  }
  return null;
}

export async function lookupWord(rawWord: string, lang: AppLang = 'en'): Promise<LexicalEntry> {
  const clean = rawWord.trim().toLowerCase().replace(/[^\p{L}'-]/gu, '');
  if (!clean) throw new Error('Enter a word to look up.');

  const cacheKey = `${lang}:${clean}`;
  const cache = loadDictCache();
  if (cache[cacheKey]) {
    const cached = { ...cache[cacheKey], source: 'cache' as const };
    recordWordHistory(cached);
    return cached;
  }

  const bank = WORD_BANK_BY_LANG[lang] || EN_BANK;
  const curated =
    bank.find(w => w.word.toLowerCase() === clean) ||
    bank.find(w => foldAccents(w.word) === foldAccents(clean));

  const studyPrefs = loadStudyPrefs();
  if (studyPrefs.localOnly) {
    const offlineEntry = await lookupWordOfflineAsync(clean, lang);
    if (offlineEntry) {
      recordWordHistory(offlineEntry);
      return offlineEntry;
    }
    throw new Error(`No offline lexicon entry found for "${clean}" in Strict Local-Only Mode.`);
  }

  const apiKey = loadGeminiApiKey();
  const canUseGemini = !studyPrefs.localOnly && Boolean(apiKey.trim());

  try {
    const dictUrl = `https://api.dictionaryapi.dev/api/v2/entries/${lang}/${encodeURIComponent(curated?.word || clean)}`;
    const synUrl =
      lang === 'en'
        ? `https://api.datamuse.com/words?rel_syn=${encodeURIComponent(clean)}&max=14`
        : lang === 'es'
          ? `https://api.datamuse.com/words?v=es&ml=${encodeURIComponent(curated?.word || clean)}&max=12`
          : '';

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
      >(dictUrl),
      synUrl ? fetchJsonWithTimeout<Array<{ word?: string }>>(synUrl) : Promise.resolve([] as Array<{ word?: string }>),
    ]);

    const datamuseSyns =
      synRes.status === 'fulfilled'
        ? synRes.value.map(x => x.word || '').filter(w => w && w.toLowerCase() !== clean)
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
        lang,
        phonetic,
        meanings,
        relatedWords: Array.from(relSet).slice(0, 16),
        source: 'live',
        fetchedAt: Date.now(),
      };
      cache[cacheKey] = entry;
      saveDictCache(cache);
      recordWordHistory(entry);
      return entry;
    }

    if ((lang === 'es' || lang === 'fr') && !curated) {
      const wikt = await lookupWiktionaryNative(clean, lang);
      if (wikt) {
        if (datamuseSyns.length > 0) {
          wikt.relatedWords = datamuseSyns.slice(0, 14);
        }
        cache[cacheKey] = wikt;
        saveDictCache(cache);
        recordWordHistory(wikt);
        return wikt;
      }
    }

    if (datamuseSyns.length > 0 && curated) {
      const base = toCuratedEntry(curated, lang, 'live');
      base.relatedWords = Array.from(new Set([...base.relatedWords, ...datamuseSyns])).slice(0, 16);
      cache[cacheKey] = base;
      saveDictCache(cache);
      recordWordHistory(base);
      return base;
    }
  } catch {}

  if (curated) {
    const entry = toCuratedEntry(curated, lang, 'curated');
    cache[cacheKey] = entry;
    saveDictCache(cache);
    recordWordHistory(entry);
    return entry;
  }

  const offlineVaultEntry = await lookupWordOfflineAsync(clean, lang);
  if (offlineVaultEntry) {
    cache[cacheKey] = offlineVaultEntry;
    saveDictCache(cache);
    recordWordHistory(offlineVaultEntry);
    return offlineVaultEntry;
  }

  if (canUseGemini && (lang === 'es' || lang === 'fr')) {
    const gemEntry = await lookupWithGeminiNative(clean, lang, apiKey, false);
    if (gemEntry) {
      cache[cacheKey] = gemEntry;
      saveDictCache(cache);
      recordWordHistory(gemEntry);
      return gemEntry;
    }
  }

  const langName = APP_LANG_LABELS[lang].name;
  throw new Error(
    lang === 'en'
      ? `Could not find "${clean}" (${langName}) offline or online.`
      : `No native ${langName} entry found for "${clean}". Use "Translate / Equivalent" below to find its ${langName} equivalent.`
  );
}

export async function findLanguageEquivalent(rawWord: string, targetLang: AppLang): Promise<LexicalEntry> {
  const clean = rawWord.trim().toLowerCase().replace(/[^\p{L}'-]/gu, '');
  if (!clean) throw new Error('Enter a word to translate.');

  const eqMap = CROSS_EQUIVALENTS[clean] || CROSS_EQUIVALENTS[foldAccents(clean)];
  const mappedWord = targetLang === 'es' ? eqMap?.es : targetLang === 'fr' ? eqMap?.fr : undefined;
  if (mappedWord) {
    return lookupWord(mappedWord, targetLang);
  }

  const studyPrefs = loadStudyPrefs();
  const apiKey = loadGeminiApiKey();
  if (!studyPrefs.localOnly && apiKey.trim()) {
    const gem = await lookupWithGeminiNative(clean, targetLang, apiKey, true);
    if (gem) {
      const cache = loadDictCache();
      cache[`${targetLang}:${gem.word.toLowerCase()}`] = gem;
      saveDictCache(cache);
      recordWordHistory(gem);
      return gem;
    }
  }

  // Free MyMemory fallback when online without Gemini key
  if (targetLang !== 'en') {
    try {
      const data = await fetchJsonWithTimeout<{ responseData?: { translatedText?: string } }>(
        `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clean)}&langpair=en|${targetLang}`,
        7000
      );
      const translated = (data.responseData?.translatedText || '').trim().toLowerCase();
      if (translated && translated !== clean) {
        try {
          const native = await lookupWord(translated.split(/\s+/)[0], targetLang);
          return {
            ...native,
            geminiNote: `Equivalent for "${clean}" in ${APP_LANG_LABELS[targetLang].name}: ${translated}`,
          };
        } catch {
          return {
            word: translated,
            lang: targetLang,
            meanings: [
              {
                partOfSpeech: targetLang === 'es' ? 'equivalente' : 'équivalent',
                definitions: [{ definition: `${APP_LANG_LABELS[targetLang].name} equivalent for "${clean}".` }],
                synonyms: [],
                antonyms: [],
              },
            ],
            relatedWords: [],
            source: 'live',
            fetchedAt: Date.now(),
          };
        }
      }
    } catch {}
  }

  throw new Error(`Could not find a ${APP_LANG_LABELS[targetLang].name} equivalent for "${clean}" offline. Connect online or add a Gemini key for full translation.`);
}

export async function enrichEntryWithGemini(entry: LexicalEntry, apiKey: string): Promise<LexicalEntry> {
  const langName = APP_LANG_LABELS[entry.lang].name;
  const prompt = `Provide concise ${langName} college-desk dictionary & thesaurus enrichment for the ${langName} word "${entry.word}" (respond in ${langName}):
1. 4–6 exact synonyms (${entry.lang === 'es' ? 'sinónimos' : entry.lang === 'fr' ? 'synonymes' : 'synonyms'}) and subtle tone nuance
2. Quick etymology or memory hook
3. One memorable practice sentence in ${langName}
Keep it under 100 words.`;
  const geminiNote = await callStudyGemini(apiKey, prompt);
  const updated: LexicalEntry = { ...entry, geminiNote, fetchedAt: Date.now() };
  const cache = loadDictCache();
  cache[`${entry.lang}:${entry.word.toLowerCase()}`] = updated;
  saveDictCache(cache);
  return updated;
}

export function formatLexicalNoteBody(entry: LexicalEntry): string {
  const lines: string[] = [];
  lines.push(`${entry.word} (${APP_LANG_LABELS[entry.lang].code})${entry.phonetic ? ` ${entry.phonetic}` : ''}`);
  entry.meanings.forEach(m => {
    lines.push(`\n[${m.partOfSpeech}]`);
    m.definitions.slice(0, 3).forEach((d, idx) => {
      lines.push(`${idx + 1}. ${d.definition}`);
      if (d.example) lines.push(`   "${d.example}"`);
    });
    if (m.synonyms.length > 0) lines.push(`Synonyms: ${m.synonyms.join(', ')}`);
    if (m.antonyms.length > 0) lines.push(`Antonyms: ${m.antonyms.join(', ')}`);
  });
  if (entry.relatedWords.length > 0) {
    lines.push(`\nThesaurus / Related: ${entry.relatedWords.join(', ')}`);
  }
  if (entry.geminiNote) {
    lines.push(`\nStudy Nuance:\n${entry.geminiNote}`);
  }
  return lines.join('\n').trim();
}
