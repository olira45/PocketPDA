import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const PACKS_DIR = resolve('public/packs');
const SOURCES_DIR = '/tmp/pack-sources';
const PACK_VERSION = '2.0.0';

const OT_BOOKS = new Set([
  'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy', 'Joshua', 'Judges', 'Ruth',
  '1 Samuel', '2 Samuel', '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles',
  'Ezra', 'Nehemiah', 'Esther', 'Job', 'Psalms', 'Proverbs', 'Ecclesiastes', 'Song of Solomon',
  'Isaiah', 'Jeremiah', 'Lamentations', 'Ezekiel', 'Daniel', 'Hosea', 'Joel', 'Amos',
  'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah', 'Malachi',
]);

async function ensureSourceFile(filename, url) {
  const localPath = resolve(SOURCES_DIR, filename);
  if (existsSync(localPath)) return localPath;
  mkdirSync(SOURCES_DIR, { recursive: true });
  console.log(`Fetching ${url}...`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch ${url}: ${res.status}`);
  const text = await res.text();
  writeFileSync(localPath, text, 'utf8');
  return localPath;
}

function buildBiblePack(kjvPath) {
  const raw = readFileSync(kjvPath, 'utf8').replace(/^\uFEFF/, '');
  const kjv = JSON.parse(raw);
  let totalChapters = 0;
  let totalVerses = 0;
  const books = kjv.map((b, idx) => {
    totalChapters += b.chapters.length;
    for (const ch of b.chapters) totalVerses += ch.length;
    return {
      id: idx + 1,
      abbrev: b.abbrev,
      name: b.name,
      testament: OT_BOOKS.has(b.name) ? 'OT' : 'NT',
      chapters: b.chapters,
    };
  });

  const payload = {
    version: PACK_VERSION,
    translation: 'King James Version (Public Domain)',
    bookCount: books.length,
    chapterCount: totalChapters,
    verseCount: totalVerses,
    books,
  };
  const outPath = resolve(PACKS_DIR, 'bible-full.json');
  writeFileSync(outPath, JSON.stringify(payload), 'utf8');
  return { outPath, bytes: statSync(outPath).size, bookCount: books.length, totalChapters, totalVerses };
}

const COLLEGE_GLOSSARIES = [
  // Philosophy & Logic
  { w: 'epistemology', l: 'en', p: 'noun', d: 'Branch of philosophy investigating the origin, nature, justification, and limits of human knowledge.', s: ['theory of knowledge', 'gnoseology'], g: 'Philosophy · Core branch alongside metaphysics and ethics' },
  { w: 'ontology', l: 'en', p: 'noun', d: 'Study of being, existence, and the fundamental categories of reality.', s: ['metaphysics', 'study of being'], g: 'Philosophy · From Greek ontos (being)' },
  { w: 'teleology', l: 'en', p: 'noun', d: 'Explanation of phenomena by the purpose or end goal they serve rather than solely by prior causes.', s: ['purposefulness', 'finality'], g: 'Philosophy · Aristotle’s final cause (telos)' },
  { w: 'deontology', l: 'en', p: 'noun', d: 'Duty-based ethical theory holding that actions are intrinsically right or wrong regardless of consequences.', s: ['duty ethics', 'Kantian ethics'], g: 'Ethics · Contrasted with consequentialism' },
  { w: 'consequentialism', l: 'en', p: 'noun', d: 'Ethical framework judging the rightness of an action strictly by its outcomes or net consequences.', s: ['teleological ethics', 'outcome ethics'], g: 'Ethics · Includes utilitarianism' },
  { w: 'virtue ethics', l: 'en', p: 'noun', d: 'Moral philosophy centering on cultivating steady character traits (prudence, justice, fortitude, temperance) rather than isolated rules.', s: ['character ethics', 'aretaic ethics'], g: 'Ethics · Aristotle & Aquinas tradition' },
  { w: 'steelman', l: 'en', p: 'verb', d: 'To reconstruct an opponent’s argument in its strongest, most charitable form before critiquing it.', s: ['charitable interpretation', 'best-case framing'], g: 'Logic & Rhetoric · Opposite of strawman fallacy' },
  { w: 'hermeneutics', l: 'en', p: 'noun', d: 'Theory and methodology of textual interpretation, especially of scripture, law, and philosophical works.', s: ['exegesis', 'interpretation'], g: 'Philosophy & Theology · From Greek hermeneuein' },
  { w: 'phenomenology', l: 'en', p: 'noun', d: 'Philosophical study of structures of conscious experience from the first-person point of view.', s: ['experiential analysis'], g: 'Philosophy · Husserl, Heidegger, Merleau-Ponty' },
  { w: 'eudaimonia', l: 'en', p: 'noun', d: 'Human flourishing or deep well-being achieved through living virtuously and purposefully.', s: ['flourishing', 'blessedness'], g: 'Philosophy · Aristotelian ethics' },
  { w: 'dialectic', l: 'en', p: 'noun', d: 'Method of reasoned inquiry testing opposing claims through structured dialogue to uncover truth.', s: ['disputation', 'Socratic method'], g: 'Philosophy · Plato, Hegel' },
  { w: 'categorical imperative', l: 'en', p: 'noun', d: 'Kant’s unconditional moral law: act only according to a maxim you could will as a universal law, treating persons never merely as means.', s: ['universal moral duty'], g: 'Ethics · Immanuel Kant' },
  { w: 'aporia', l: 'en', p: 'noun', d: 'A state of genuine philosophical puzzlement or impasse that spurs deeper inquiry.', s: ['perplexity', 'impasse'], g: 'Philosophy · Socratic dialogues' },
  { w: 'syllogism', l: 'en', p: 'noun', d: 'Deductive argument deriving a conclusion logically from two premises (major and minor).', s: ['deductive inference'], g: 'Formal Logic · Aristotle’s Organon' },
  { w: 'falsifiability', l: 'en', p: 'noun', d: 'Criterion that an empirical hypothesis must be testable in a way that could potentially prove it false.', s: ['testability', 'refutability'], g: 'Philosophy of Science · Karl Popper' },
  // Religious Studies, Theology & Living Faith
  { w: 'orthopraxy', l: 'en', p: 'noun', d: 'Rightful, faithful lived practice and ethical action embodying one’s beliefs daily.', s: ['right practice', 'faithful action'], g: 'Religious Studies · Paired with orthodoxy (right belief)' },
  { w: 'imago dei', l: 'en', p: 'noun', d: 'The image of God borne by every human being, grounding intrinsic dignity, moral agency, and neighbor-love.', s: ['image of God', 'human dignity'], g: 'Theology · Genesis 1:27' },
  { w: 'providence', l: 'en', p: 'noun', d: 'God’s purposeful governance and sustaining care over creation, working redemptively through natural and human second causes.', s: ['divine governance', 'sustaining care'], g: 'Theology · Distinguished from fatalism' },
  { w: 'soteriology', l: 'en', p: 'noun', d: 'Theological study of salvation, redemption, and reconciliation with God.', s: ['doctrine of salvation'], g: 'Theology · From Greek soteria (salvation)' },
  { w: 'christology', l: 'en', p: 'noun', d: 'Theological reflection on the person, nature, and redemptive work of Jesus Christ.', s: ['doctrine of Christ'], g: 'Theology · John 1:14, Colossians 1' },
  { w: 'eschatology', l: 'en', p: 'noun', d: 'Study of ultimate destiny, renewal of creation, and the consummation of God’s redemptive plan.', s: ['hope of new creation'], g: 'Theology · Revelation 21' },
  { w: 'exegesis', l: 'en', p: 'noun', d: 'Careful drawing out of a text’s original meaning in light of grammar, genre, and historical context.', s: ['close reading', 'textual exposition'], g: 'Biblical Studies · Opposite of eisegesis (reading into)' },
  { w: 'theodicy', l: 'en', p: 'noun', d: 'Defense of God’s goodness and justice in the face of human suffering and moral evil.', s: ['problem of evil inquiry'], g: 'Philosophy of Religion · Cosmic asymmetry & free will' },
  { w: 'kenosis', l: 'en', p: 'noun', d: 'Self-emptying humility exemplified by Christ in the Incarnation and Cross.', s: ['self-giving humility'], g: 'Theology · Philippians 2:6–8' },
  { w: 'covenant', l: 'en', p: 'noun', d: 'Solemn relational bond and promise initiated by God binding people in faithfulness and love.', s: ['testament', 'sacred promise'], g: 'Biblical Studies · Abrahamic, Mosaic, New Covenant' },
  { w: 'agape', l: 'en', p: 'noun', d: 'Self-giving, unconditional love seeking the concrete good of God and neighbor.', s: ['neighbor-love', 'charity'], g: 'Christian Ethics · 1 Corinthians 13' },
  { w: 'second causes', l: 'en', p: 'noun', d: 'Created natural processes and genuine human choices through which God’s providence operates without forcing evil.', s: ['instrumental causes'], g: 'Theology · Aquinas & Living Faith' },
  // Peace Studies, History & Political Science
  { w: 'positive peace', l: 'en', p: 'noun', d: 'Not merely the absence of war, but the presence of justice, mutual trust, reconciled institutions, and human flourishing.', s: ['just peace', 'shalom'], g: 'Peace Studies · Johan Galtung / Biblical Shalom' },
  { w: 'negative peace', l: 'en', p: 'noun', d: 'Absence of direct physical violence or active hostilities without necessarily resolving underlying injustice.', s: ['ceasefire', 'absence of war'], g: 'Peace Studies · Contrasted with positive peace' },
  { w: 'restorative justice', l: 'en', p: 'noun', d: 'Justice model focused on repairing harm, accountability, and healing relationships rather than purely punitive retaliation.', s: ['reconciliatory justice'], g: 'Peace Studies & Law' },
  { w: 'subsidiarity', l: 'en', p: 'noun', d: 'Governance principle holding that decisions should be handled by the smallest, most local competent community rather than distant centralization.', s: ['localism', 'decentralization'], g: 'Political Philosophy' },
  { w: 'historiography', l: 'en', p: 'noun', d: 'Study of historical writing, sources, methods, and how interpretations of the past evolve.', s: ['historical method'], g: 'History · Primary vs. secondary sources' },
  { w: 'constitutionalism', l: 'en', p: 'noun', d: 'Principle that government authority is derived from and bounded by a body of fundamental law protecting rights.', s: ['rule of law', 'limited government'], g: 'Political Science' },
  { w: 'sovereignty', l: 'en', p: 'noun', d: 'Supreme legitimate authority within a political territory or over one’s moral agency.', s: ['supreme authority', 'autonomy'], g: 'Political Science' },
  // STEM & Mathematics
  { w: 'eigenvalue', l: 'en', p: 'noun', d: 'Scalar factor by which a linear transformation stretches or shrinks an eigenvector without changing its direction.', s: ['characteristic value'], g: 'Linear Algebra · Av = λv' },
  { w: 'derivative', l: 'en', p: 'noun', d: 'Instantaneous rate of change of a function with respect to a variable; slope of the tangent line.', s: ['rate of change', 'differential'], g: 'Calculus · Limit of difference quotient' },
  { w: 'integral', l: 'en', p: 'noun', d: 'Accumulation of a quantity over an interval, geometrically representing signed area under a curve.', s: ['antiderivative', 'accumulation'], g: 'Calculus · Fundamental Theorem of Calculus' },
  { w: 'stochastic', l: 'en', p: 'adjective', d: 'Involving a random variable or probability distribution rather than purely deterministic behavior.', s: ['probabilistic', 'random'], g: 'Statistics & Physics' },
  { w: 'homeostasis', l: 'en', p: 'noun', d: 'Self-regulating biological process by which organisms maintain stable internal conditions despite external change.', s: ['equilibrium', 'self-regulation'], g: 'Biology · Feedback loops' },
  { w: 'stoichiometry', l: 'en', p: 'noun', d: 'Quantitative calculation of reactants and products in balanced chemical reactions based on conservation of mass.', s: ['reaction balancing'], g: 'Chemistry · Mole ratios' },
  { w: 'entropy', l: 'en', p: 'noun', d: 'Measure of energy dispersal or microscopic disorder in a thermodynamic or information system.', s: ['disorder', 'uncertainty'], g: 'Physics & Information Theory · Second Law' },
  { w: 'mitochondria', l: 'en', p: 'noun', d: 'Double-membraned eukaryotic organelles generating cellular ATP through oxidative phosphorylation.', s: ['cellular powerhouses'], g: 'Cell Biology' },
  // Literature & Rhetoric
  { w: 'ethos', l: 'en', p: 'noun', d: 'Rhetorical appeal grounded in the speaker’s credibility, character, and goodwill.', s: ['credibility', 'moral authority'], g: 'Rhetoric · Aristotle’s triad (ethos, pathos, logos)' },
  { w: 'pathos', l: 'en', p: 'noun', d: 'Rhetorical appeal engaging the audience’s empathy, values, and lived emotion.', s: ['emotional appeal'], g: 'Rhetoric' },
  { w: 'logos', l: 'en', p: 'noun', d: 'Rhetorical appeal to reasoned structure, evidence, and logical coherence; in John 1, the divine Word.', s: ['reason', 'word'], g: 'Rhetoric & Theology' },
  { w: 'motif', l: 'en', p: 'noun', d: 'Recurring image, phrase, symbol, or structural pattern that reinforces a work’s central theme.', s: ['recurring pattern', 'leitmotif'], g: 'Literature' },
  { w: 'allegory', l: 'en', p: 'noun', d: 'Narrative in which characters, settings, and events systematically represent moral, spiritual, or political truths.', s: ['extended metaphor', 'parable'], g: 'Literature' },
  // Skilled Trades & Practical Engineering
  { w: 'ohm’s law', l: 'en', p: 'noun', d: 'Fundamental electrical relation stating voltage equals current times resistance (V = I × R).', s: ['electrical circuit law'], g: 'Electrical Trades' },
  { w: 'lockout tagout', l: 'en', p: 'noun', d: 'Safety procedure ensuring hazardous energy sources are isolated and locked before equipment maintenance.', s: ['LOTO', 'energy isolation'], g: 'Trades Safety · OSHA standard' },
  { w: 'torque', l: 'en', p: 'noun', d: 'Rotational force applied around an axis, measured in foot-pounds or Newton-meters.', s: ['moment of force', 'rotational force'], g: 'Mechanical Trades & Physics' },
  { w: 'load-bearing', l: 'en', p: 'adjective', d: 'Supporting structural weight from roof or upper floors down to the foundation.', s: ['structural', 'weight-supporting'], g: 'Carpentry & Construction' },
  { w: 'blueprint reading', l: 'en', p: 'noun', d: 'Interpreting architectural, electrical, or mechanical scale drawings, tolerances, symbols, and elevation views.', s: ['plan reading'], g: 'Skilled Trades' },
  // Spanish Academic & Core Terms
  { w: 'epistemología', l: 'es', p: 'sustantivo', d: 'Rama de la filosofía que estudia los fundamentos, métodos y límites del conocimiento humano.', s: ['teoría del conocimiento'], g: 'Filosofía' },
  { w: 'ortopraxis', l: 'es', p: 'sustantivo', d: 'Práctica recta y coherente de la fe y la ética en la vida cotidiana.', s: ['práctica fiel', 'coherencia ética'], g: 'Estudios Religiosos' },
  { w: 'providencia', l: 'es', p: 'sustantivo', d: 'Cuidado y gobierno sabio de Dios sobre la creación y la historia humana.', s: ['cuidado divino'], g: 'Teología' },
  { w: 'silogismo', l: 'es', p: 'sustantivo', d: 'Razonamiento deductivo que extrae una conclusión necesaria a partir de dos premisas.', s: ['deducción lógica'], g: 'Lógica' },
  { w: 'hermenéutica', l: 'es', p: 'sustantivo', d: 'Arte y teoría de interpretar textos históricos, literarios o sagrados con rigor.', s: ['interpretación', 'exégesis'], g: 'Humanidades' },
  { w: 'resiliencia', l: 'es', p: 'sustantivo', d: 'Capacidad de adaptarse, resistir y reconstruirse con entereza frente a la adversidad.', s: ['entereza', 'fortaleza'], g: 'Psicología y Ética' },
  { w: 'justicia restaurativa', l: 'es', p: 'sustantivo', d: 'Enfoque de justicia orientado a reparar el daño, asumir responsabilidad y sanar vínculos.', s: ['reconciliación'], g: 'Estudios de Paz' },
  { w: 'derivada', l: 'es', p: 'sustantivo', d: 'Tasa de cambio instantánea de una función respecto a una variable.', s: ['razón de cambio'], g: 'Cálculo' },
  { w: 'homeostasis', l: 'es', p: 'sustantivo', d: 'Capacidad de un organismo para mantener estables sus condiciones internas.', s: ['equilibrio interno'], g: 'Biología' },
  { w: 'templanza', l: 'es', p: 'sustantivo', d: 'Virtud cardinal que modera los deseos y cultiva el dominio propio.', s: ['moderación', 'sobriedad'], g: 'Ética de las Virtudes' },
  { w: 'prudencia', l: 'es', p: 'sustantivo', d: 'Virtud cardinal de discernir el bien y elegir los medios adecuados para obrar rectamente.', s: ['sabiduría práctica', 'sensatez'], g: 'Ética de las Virtudes' },
  { w: 'fortaleza', l: 'es', p: 'sustantivo', d: 'Virtud cardinal que da firmeza y valor frente a las pruebas y dificultades.', s: ['valentía', 'constancia'], g: 'Ética de las Virtudes' },
  // French Academic & Core Terms
  { w: 'épistémologie', l: 'fr', p: 'nom', d: 'Branche de la philosophie étudiant les fondements, les méthodes et les limites de la connaissance.', s: ['théorie de la connaissance'], g: 'Philosophie' },
  { w: 'orthopraxie', l: 'fr', p: 'nom', d: 'Mise en pratique fidèle et juste des convictions morales et spirituelles au quotidien.', s: ['action droite'], g: 'Études religieuses' },
  { w: 'providence', l: 'fr', p: 'nom', d: 'Action bienveillante et ordonnée par laquelle Dieu veille sur la création.', s: ['soin divin'], g: 'Théologie' },
  { w: 'syllogisme', l: 'fr', p: 'nom', d: 'Raisonnement déductif tirant une conclusion nécessaire de deux prémisses.', s: ['déduction logique'], g: 'Logique' },
  { w: 'herméneutique', l: 'fr', p: 'nom', d: 'Science et méthode de l’interprétation rigoureuse des textes.', s: ['exégèse', 'interprétation'], g: 'Humanités' },
  { w: 'résilience', l: 'fr', p: 'nom', d: 'Capacité à surmonter les épreuves et à se reconstruire avec force.', s: ['fermeté', 'endurance'], g: 'Éthique et psychologie' },
  { w: 'justice réparatrice', l: 'fr', p: 'nom', d: 'Démarche visant à réparer le préjudice, responsabiliser et restaurer le lien humain.', s: ['réconciliation'], g: 'Études de la paix' },
  { w: 'dérivée', l: 'fr', p: 'nom', d: 'Taux de variation instantané d’une fonction par rapport à sa variable.', s: ['taux de variation'], g: 'Calcul' },
  { w: 'homéostasie', l: 'fr', p: 'nom', d: 'Processus par lequel un organisme maintient l’équilibre de son milieu intérieur.', s: ['équilibre interne'], g: 'Biologie' },
  { w: 'tempérance', l: 'fr', p: 'nom', d: 'Vertu cardinale assurant la maîtrise de soi et la juste mesure.', s: ['modération', 'maîtrise'], g: 'Éthique des vertus' },
  { w: 'prudence', l: 'fr', p: 'nom', d: 'Vertu cardinale du discernement pratique guidant l’action juste.', s: ['sagesse pratique', 'discernement'], g: 'Éthique des vertus' },
  { w: 'force d’âme', l: 'fr', p: 'nom', d: 'Vertu cardinale donnant le courage et la persévérance dans l’épreuve.', s: ['courage', 'constance'], g: 'Éthique des vertus' },
];

function inferPosFromDef(def) {
  const low = def.toLowerCase();
  if (low.startsWith('to ')) return 'verb';
  if (low.startsWith('a ') || low.startsWith('an ') || low.startsWith('the ')) return 'noun';
  if (low.includes('pertaining to') || low.includes('relating to') || low.includes('characterized by')) return 'adjective';
  if (low.startsWith('in a ') && low.includes('manner')) return 'adverb';
  return 'word';
}

function buildLexiconPack(websterPath) {
  const rawWeb = JSON.parse(readFileSync(websterPath, 'utf8'));
  const entries = [];
  const seen = new Set();

  for (const item of COLLEGE_GLOSSARIES) {
    const key = `${item.l}:${item.w.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push(item);
  }

  // Keep clean, non-cross-reference English words from Webster's Public Domain Dictionary
  // staying strictly under 7.5 MB for the final JSON pack.
  const MAX_LEXICON_BYTES = 7_850_000;
  let approxBytes = JSON.stringify(entries).length + 256;

  const sortedWords = Object.keys(rawWeb).sort();
  for (const rawWord of sortedWords) {
    if (approxBytes >= MAX_LEXICON_BYTES) break;
    const w = rawWord.trim().toLowerCase();
    if (w.length < 3 || w.length > 26 || !/^[a-z]+$/.test(w)) continue;
    const key = `en:${w}`;
    if (seen.has(key)) continue;

    let def = String(rawWeb[rawWord] || '').replace(/\s+/g, ' ').trim();
    if (!def || def.length < 12) continue;
    // Skip bare cross-reference stubs like "See Foo." or "Alt. of Bar."
    if (/^(see|same as|alt\.|var\.|obs\.|pl\. of|p\. p\. of)\b/i.test(def) && def.length < 45) continue;
    if (def.length > 220) {
      const cut = def.slice(0, 217);
      const sp = cut.lastIndexOf(' ');
      def = `${(sp > 140 ? cut.slice(0, sp) : cut).trim()}...`;
    }

    const entry = {
      w,
      l: 'en',
      p: inferPosFromDef(def),
      d: def,
    };
    const serializedLen = JSON.stringify(entry).length + 1;
    if (approxBytes + serializedLen > MAX_LEXICON_BYTES) break;
    seen.add(key);
    entries.push(entry);
    approxBytes += serializedLen;
  }

  const payload = {
    version: PACK_VERSION,
    entryCount: entries.length,
    languages: ['en', 'es', 'fr'],
    sources: [
      'Curated College Academic Glossaries (EN/ES/FR)',
      'Webster’s Unabridged Dictionary (1913 Public Domain)',
    ],
    entries,
  };

  const outPath = resolve(PACKS_DIR, 'lexicon-academic.json');
  writeFileSync(outPath, JSON.stringify(payload), 'utf8');
  return { outPath, bytes: statSync(outPath).size, entryCount: entries.length };
}

function buildLearningPrimersPack() {
  const primers = {
    version: PACK_VERSION,
    subjectCount: 6,
    subjects: {
      math: {
        title: 'Mathematics',
        foundationalConcepts: [
          { term: 'Limit & Continuity', summary: 'Behavior of f(x) arbitrarily close to a point; basis for derivatives and integrals.', example: 'lim(x->0) sin(x)/x = 1' },
          { term: 'Derivative (Instantaneous Rate)', summary: 'Slope of the tangent line and local linear approximation.', example: 'd/dx (x^3) = 3x^2' },
          { term: 'Fundamental Theorem of Calculus', summary: 'Links differentiation and definite integration as inverse operations.', example: 'Integral from a to b of f(x)dx = F(b) - F(a)' },
          { term: 'Vector Space & Span', summary: 'Set of vectors closed under addition and scalar multiplication; span covers all linear combinations.', example: 'Standard basis {(1,0), (0,1)} spans R^2' },
          { term: 'Eigenvalues & Eigenvectors', summary: 'Invariant directions under a linear map Av = lambda*v.', example: 'Principal axes in data compression and oscillations' },
          { term: 'Bayes’ Theorem', summary: 'Updates prior belief P(H) given new evidence E: P(H|E) = P(E|H)P(H)/P(E).', example: 'Diagnostic test false-positive adjustment' },
          { term: 'Proof by Contradiction & Induction', summary: 'Contradiction assumes ~P to derive impossibility; induction proves base case P(1) and step P(k)->P(k+1).', example: 'Irrationality of sqrt(2)' },
        ],
        keyThinkers: [
          { name: 'Euclid of Alexandria', era: 'c. 300 BC', contribution: 'Axiomatic geometry and rigorous deductive proof in Elements.' },
          { name: 'Muhammad ibn Musa al-Khwarizmi', era: 'c. 780–850', contribution: 'Systematic algebra (al-jabr) and algorithmic solution methods.' },
          { name: 'Isaac Newton & Gottfried Leibniz', era: '17th Century', contribution: 'Independent invention of differential and integral calculus.' },
          { name: 'Leonhard Euler', era: '1707–1783', contribution: 'Function notation f(x), graph theory, and e^(i*pi) + 1 = 0.' },
          { name: 'Emmy Noether', era: '1882–1935', contribution: 'Abstract algebra (rings/ideals) and symmetry-conservation theorem.' },
        ],
        primaryFrameworks: [
          { title: 'Polya’s 4-Step Problem Solving', steps: ['Understand the unknowns, data, and constraints.', 'Devise a plan (draw, test small cases, match patterns).', 'Carry out each algebraic/logical step cleanly.', 'Verify edge cases, units, and reasonableness.'] },
          { title: 'Proof Verification Checklist', steps: ['List every hypothesis explicitly.', 'Check quantifiers (for all vs. there exists).', 'Ensure zero division by zero or unstated assumptions.', 'Test conclusion on a concrete boundary case.'] },
        ],
        logicalFallaciesAndLenses: [
          { name: 'Base-Rate Neglect', description: 'Ignoring prior probability when interpreting conditional statistics.', checkQuestion: 'What is the underlying prevalence before this test?' },
          { name: 'Dividing by Zero / Extraneous Roots', description: 'Algebraic manipulation that silently introduces invalid domain solutions.', checkQuestion: 'Did every step preserve equivalence on the domain?' },
          { name: 'Affirming the Consequent', description: 'Assuming "If P then Q; Q is true; therefore P" is valid.', checkQuestion: 'Could another hypothesis Q cause the same result?' },
        ],
        timeline: [
          { period: 'c. 300 BC', milestone: 'Euclid’s Elements codifies axiomatic proof.' },
          { period: 'c. 820 AD', milestone: 'Al-Khwarizmi publishes foundational treatise on algebra.' },
          { period: '1687', milestone: 'Newton’s Principia applies calculus to universal gravitation.' },
          { period: '1936', milestone: 'Alan Turing formalizes computability and algorithms.' },
        ],
        seminarGuides: [
          { title: 'Why Proof Matters Beyond Computation', prompt: 'Explain the difference between verifying 1,000 examples and proving a statement for all integers.', takeaways: ['Counterexamples disprove universal claims.', 'Induction bridges finite steps to infinity.'] },
        ],
      },
      english: {
        title: 'English & Literature / Language Arts',
        foundationalConcepts: [
          { term: 'Thesis & Counterargument', summary: 'A debatable central claim strengthened by charitably engaging the strongest counter-evidence.', example: 'Although X suggests..., close reading of Y reveals...' },
          { term: 'Aristotelian Appeals (Ethos, Pathos, Logos)', summary: 'Credibility, empathy, and reasoned evidence working together in persuasive prose.', example: 'Balanced civic speech' },
          { term: 'Close Reading & Diction', summary: 'Analyzing word choice, syntax, imagery, and tone rather than summarizing plot.', example: 'Tracking recurring light/dark motifs' },
          { term: 'Narrative Point of View', summary: 'First-person, third-person limited, or omniscient perspective shaping reader trust.', example: 'Unreliable narrator irony' },
          { term: 'Concise Active Voice', summary: 'Placing clear agents as grammatical subjects with strong verbs.', example: '"The committee approved the draft" vs. passive wordiness' },
        ],
        keyThinkers: [
          { name: 'Aristotle', era: '384–322 BC', contribution: 'Rhetoric and Poetics: ethos, pathos, logos, plot, and catharsis.' },
          { name: 'William Shakespeare', era: '1564–1616', contribution: 'Dramatic mastery of character psychology and blank verse.' },
          { name: 'George Orwell', era: '1903–1950', contribution: 'Politics and the English Language: plain, honest prose against euphemism.' },
          { name: 'C.S. Lewis', era: '1898–1963', contribution: 'Literary criticism, myth, and lucid apologetic prose.' },
        ],
        primaryFrameworks: [
          { title: 'ICE Quotation Integration', steps: ['Introduce the speaker and context.', 'Cite the exact brief quote with page number.', 'Explain how the language proves your claim.'] },
          { title: '5-Pass Revision Loop', steps: ['Check thesis clarity.', 'Verify paragraph topic sentences.', 'Cut filler adjectives and passive padding.', 'Read aloud for cadence and rhythm.', 'Verify MLA/APA/Chicago citations.'] },
          { title: 'Lasallian Vernacular Teaching Loop', steps: ['State the main idea in ordinary everyday words first.', 'Lay down 2–3 solid building blocks before adding technical terms.', 'Pair the concept with a concrete everyday analogy (map vs. ocean, house renovation).'] },
        ],
        logicalFallaciesAndLenses: [
          { name: 'Ad Hominem', description: 'Attacking the author’s motive or character instead of the text’s argument.', checkQuestion: 'Does my critique address the claim itself?' },
          { name: 'Strawman Summary', description: 'Caricaturing an opposing view before refuting it.', checkQuestion: 'Would the author recognize this summary as fair?' },
          { name: 'Moral Lens: Truthfulness in Language', description: 'Using precise words rather than manipulative spin.', checkQuestion: 'At what cost does exaggerated rhetoric harm clarity?' },
        ],
        timeline: [
          { period: '4th c. BC', milestone: 'Aristotle composes Rhetoric and Poetics.' },
          { period: '1600s', milestone: 'King James Bible & Shakespeare shape modern English cadence.' },
          { period: '1946', milestone: 'Orwell’s essay champions clear, honest public prose.' },
        ],
        seminarGuides: [
          { title: 'Reading Literature with Empathy and Discernment', prompt: 'How do motif and dialogue expose character blind spots without authorial preaching?', takeaways: ['Show-don’t-tell reveals moral tension.', 'Cadence mirrors inner composure or chaos.'] },
        ],
      },
      history: {
        title: 'History & Political Science',
        foundationalConcepts: [
          { term: 'Primary vs. Secondary Sources', summary: 'Direct contemporaneous artifacts/documents vs. later scholarly analysis.', example: 'Treaty text vs. modern textbook summary' },
          { term: 'Positive vs. Negative Peace', summary: 'Absence of armed violence (negative) vs. presence of justice, reconciliation, and flourishing (positive).', example: 'Post-war reconstruction vs. temporary truce' },
          { term: 'Separation of Powers & Checks', summary: 'Dividing legislative, executive, and judicial authority to prevent tyranny.', example: 'Constitutional governance' },
          { term: 'Realism, Liberalism & Constructivism', summary: 'IR frameworks emphasizing power/security, institutions/trade, or shared norms/identities.', example: 'Analyzing diplomatic treaties' },
          { term: 'Historiographical Context', summary: 'Evaluating who wrote a record, for whom, when, and what silences remain.', example: 'Cross-checking court chronicles with letters' },
        ],
        keyThinkers: [
          { name: 'Thucydides', era: 'c. 460–400 BC', contribution: 'Empirical history and power dynamics in History of the Peloponnesian War.' },
          { name: 'Montesquieu', era: '1689–1755', contribution: 'The Spirit of the Laws: separation of powers.' },
          { name: 'Alexis de Tocqueville', era: '1805–1859', contribution: 'Democracy in America: civic associations and voluntary virtue.' },
          { name: 'Martin Luther King Jr.', era: '1929–1968', contribution: 'Nonviolent moral resistance anchored in natural law and neighbor-love.' },
        ],
        primaryFrameworks: [
          { title: 'SOAPS Primary Source Protocol', steps: ['Speaker (author & role)', 'Occasion (date, crisis, setting)', 'Audience (intended readers)', 'Purpose (persuade, legislate, record)', 'Significance & Corroboration'] },
        ],
        logicalFallaciesAndLenses: [
          { name: 'Presentism', description: 'Judging historical actors without understanding their available knowledge or constraints while still holding moral clarity.', checkQuestion: 'What constraints did actors face, and what universal moral truth still holds?' },
          { name: 'Post Hoc Ergo Propter Hoc', description: 'Assuming event A caused event B solely because A happened first.', checkQuestion: 'What structural or multi-causal factors intervened?' },
          { name: 'At What Cost? (Peace & Power Lens)', description: 'Asking whether a geopolitical victory created lasting justice or seeded future grievance.', checkQuestion: 'Does this policy build positive peace or merely suppress symptoms?' },
        ],
        timeline: [
          { period: '1215', milestone: 'Magna Carta limits sovereign power under law.' },
          { period: '1648', milestone: 'Peace of Westphalia shapes modern state sovereignty.' },
          { period: '1787', milestone: 'US Constitution codifies federal separation of powers.' },
          { period: '1948', milestone: 'Universal Declaration of Human Rights.' },
        ],
        seminarGuides: [
          { title: 'Balancing Realism and Moral Restraint', prompt: 'When nations pursue security, how do Entry #63’s Art of Peace and Art of Love reshape strategy?', takeaways: ['Deterrence without cruelty.', 'Reconciliation secures durable peace.'] },
        ],
      },
      science: {
        title: 'Science (All Sciences)',
        foundationalConcepts: [
          { term: 'Falsifiable Hypothesis & Controls', summary: 'Testable prediction isolating independent, dependent, and controlled variables.', example: 'Double-blind experimental trial' },
          { term: 'Conservation of Energy & Mass', summary: 'Total energy/mass within a closed system boundary remains constant across transformations.', example: 'Balancing chemical equations & mechanical energy' },
          { term: 'Cellular Respiration & ATP', summary: 'Converting glucose and oxygen into usable ATP energy inside mitochondria.', example: 'C6H12O6 + 6O2 -> 6CO2 + 6H2O + ATP' },
          { term: 'Newton’s Laws & Equilibrium', summary: 'Inertia, F = ma, and equal-opposite action/reaction pairs.', example: 'Free-body force diagram before solving' },
          { term: 'Thermodynamics (1st & 2nd Laws)', summary: 'Energy conservation and inevitable entropy increase in spontaneous isolated processes.', example: 'Heat engine efficiency limits' },
        ],
        keyThinkers: [
          { name: 'Ibn al-Haytham (Alhazen)', era: '965–1040', contribution: 'Controlled empirical experimentation in Book of Optics.' },
          { name: 'Galileo Galilei', era: '1564–1642', contribution: 'Kinematic laws and telescopic observation.' },
          { name: 'Marie Curie', era: '1867–1934', contribution: 'Pioneering radioactivity research; first two-time Nobel laureate.' },
          { name: 'Gregor Mendel', era: '1822–1884', contribution: 'Quantitative laws of genetic inheritance.' },
        ],
        primaryFrameworks: [
          { title: 'Lab Analysis Workflow', steps: ['Define system boundary & units.', 'State null & alternative hypotheses.', 'Record raw measurements with uncertainty.', 'Compare model prediction vs. observed error bars.', 'Report limitations honestly.'] },
        ],
        logicalFallaciesAndLenses: [
          { name: 'Correlation vs. Causation', description: 'Confusing observed association with direct causal mechanism.', checkQuestion: 'Have confounding variables been controlled?' },
          { name: 'Cherry-Picking Data', description: 'Highlighting supportive trials while discarding anomalies.', checkQuestion: 'Were outliers investigated transparently?' },
        ],
        timeline: [
          { period: '1021', milestone: 'Ibn al-Haytham advances controlled experimental method.' },
          { period: '1869', milestone: 'Mendeleev organizes the Periodic Table of Elements.' },
          { period: '1953', milestone: 'DNA double-helix structure elucidated.' },
        ],
        seminarGuides: [
          { title: 'Drawing the System Boundary First', prompt: 'Why do dimensional analysis and conservation checks prevent most STEM errors before any calculator is touched?', takeaways: ['Units catch formula mistakes immediately.', 'Scale checks validate intuition.'] },
        ],
      },
      philosophy: {
        title: 'Philosophy',
        foundationalConcepts: [
          { term: 'Validity vs. Soundness', summary: 'A deductive argument is valid if conclusion follows from premises; sound if valid AND all premises are true.', example: 'Checking both form and factual truth' },
          { term: 'Four Cardinal Virtues', summary: 'Prudence (wise discernment), Justice (giving each their due), Fortitude (steady courage), Temperance (self-mastery).', example: 'Daily habit formation' },
          { term: 'Kierkegaard’s Neighbor-Love', summary: 'Love grounded in duty and selfless attention to the concrete person before us, guarding against hidden self-deception.', example: 'Works of Love' },
          { term: 'Cosmic Asymmetry of Good & Evil', summary: 'Goodness is original and self-sustaining; evil is derivative/parasitic, a distortion of good.', example: 'Augustine & A Living Faith' },
          { term: 'Is-Ought Distinction', summary: 'Descriptive facts alone do not logically establish moral obligation without a normative premise.', example: 'Hume’s Guillotine' },
        ],
        keyThinkers: [
          { name: 'Socrates & Plato', era: '5th–4th c. BC', contribution: 'Elenchus dialogue, virtue as soul harmony, and love of wisdom.' },
          { name: 'Aristotle', era: '384–322 BC', contribution: 'Nicomachean Ethics: habit, the golden mean, and eudaimonia.' },
          { name: 'Thomas Aquinas', era: '1225–1274', contribution: 'Synthesis of faith and reason, natural law, and second causes.' },
          { name: 'Søren Kierkegaard', era: '1813–1855', contribution: 'Existential earnestness, stages on life’s way, and neighbor-love.' },
          { name: 'C.S. Lewis', era: '1898–1963', contribution: 'Everyday analogies, Mere Christianity’s Great Hallway posture, and paired-extremes moral discernment.' },
        ],
        primaryFrameworks: [
          { title: 'Philosophical Argument Audit', steps: ['Restate the thesis in steelman form.', 'List explicit and hidden premises.', 'Test deductive validity or inductive strength.', 'Test balance against paired opposite extremes and weigh Peace Studies moral cost.'] },
        ],
        logicalFallaciesAndLenses: [
          { name: 'Equivocation', description: 'Shifting a key term’s meaning mid-argument.', checkQuestion: 'Does every occurrence of this word mean the exact same thing?' },
          { name: 'False Dichotomy', description: 'Forcing two extremes while ignoring constructive synthesis.', checkQuestion: 'Is there a third path honoring both values?' },
          { name: 'Moral Lens: Entry #63 Filter', description: 'Filtering clever strategy through the Art of Love so means never betray the neighbor.', checkQuestion: 'Effective yes—but at what moral or relational cost?' },
        ],
        timeline: [
          { period: 'c. 380 BC', milestone: 'Plato’s Republic examines justice and the soul.' },
          { period: '1273', milestone: 'Aquinas’s Summa Theologiae harmonizes reason and revelation.' },
          { period: '1847', milestone: 'Kierkegaard publishes Works of Love.' },
        ],
        seminarGuides: [
          { title: 'Self-Examination & Blind Spots', prompt: 'How can an intelligent person construct airtight logic yet remain blind to an unexamined moral premise?', takeaways: ['Test assumptions with humble peers.', 'Measure theories by lived fruit.'] },
        ],
      },
      religion: {
        title: 'Religious Studies',
        foundationalConcepts: [
          { term: 'Unified Redemptive Arc', summary: 'Creation, Imago Dei, Promise, Law & Prophets, Fulfillment in Jesus Christ, Cross & Grace, Living Faith, New Creation.', example: 'Luke 24:27; Matthew 5:17' },
          { term: 'Jesus as the Living Translation', summary: 'God’s Word made flesh (John 1:14), translating divine grace and truth into human history.', example: 'Incarnation & character of Christ' },
          { term: 'Orthopraxy & 1% Daily Growth', summary: 'Embodying faith through faithful daily habits, service, and steady character growth.', example: 'James 2:17; A Living Faith v3.4' },
          { term: 'Divine Providence & Second Causes', summary: 'God sustains and redeems history through free human agency and natural order without authoring evil.', example: 'Genesis 50:20; Romans 8:28' },
          { term: 'Entry #63: The Ultimate Filter', summary: 'Mastering both the Art of Peace and the Art of War, governed completely by the Art of Love.', example: '1 Corinthians 13:13' },
        ],
        keyThinkers: [
          { name: 'Apostle Paul', era: '1st Century', contribution: 'Epistles articulating grace, justification, reconciliation, and neighbor-love.' },
          { name: 'Augustine of Hippo', era: '354–430', contribution: 'Confessions, City of God, and evil as privation of the good.' },
          { name: 'John Baptist de La Salle', era: '1651–1719', contribution: 'Christian Educator — older-brother accompaniment, vernacular everyday instruction, and uniting daily work with God’s presence.' },
          { name: 'Søren Kierkegaard', era: '1813–1855', contribution: 'Christian existentialism and concrete neighbor-love.' },
          { name: 'Omar Lira', era: 'Contemporary', contribution: 'A Living Faith (v3.4): Orthopraxy, Cosmic Asymmetry, Providence, Guarding Chain, and The 63 Irrefutables.' },
        ],
        primaryFrameworks: [
          { title: 'Christ-Centered Textual Reading & Direct Prayer', steps: ['Read the passage in immediate chapter context.', 'Translate the core point into everyday plain language (Lasallian simplicity).', 'Address all prayer directly to Almighty God / the Lord Jesus Christ.', 'Identify one concrete orthopraxy step for today.'] },
        ],
        logicalFallaciesAndLenses: [
          { name: 'Proof-Texting Out of Context', description: 'Isolating a half-verse from its surrounding paragraph or covenant arc.', checkQuestion: 'What comes immediately before and after this verse?' },
          { name: 'Separating Orthodoxy from Orthopraxy', description: 'Treating creed as abstract trivia detached from love of neighbor.', checkQuestion: 'How does this truth transform my speech and service today?' },
        ],
        timeline: [
          { period: 'c. 30–33 AD', milestone: 'Ministry, Cross, and Resurrection of Jesus Christ.' },
          { period: '397 AD', milestone: 'Augustine writes Confessions.' },
          { period: '1517', milestone: 'Reformation renews focus on Scripture and grace.' },
        ],
        seminarGuides: [
          { title: 'Direct-to-God Prayer & Spiritual Steadiness', prompt: 'How do daily prayer rhythms (Liturgy of the Hours & 5-minute-prior windows) anchor study amid busyness?', takeaways: ['Withdrawal to pray precedes sustainable service (Luke 5:16).', 'Prayer re-centers ambition under love.'] },
        ],
      },
    },
  };

  const outPath = resolve(PACKS_DIR, 'learning-primers.json');
  writeFileSync(outPath, JSON.stringify(primers, null, 2), 'utf8');
  return { outPath, bytes: statSync(outPath).size, subjectCount: 6 };
}

async function main() {
  mkdirSync(PACKS_DIR, { recursive: true });
  const force = process.argv.includes('--force');

  const kjvPath = await ensureSourceFile(
    'en_kjv.json',
    'https://raw.githubusercontent.com/thiagobodruk/bible/master/json/en_kjv.json'
  );
  const websterPath = await ensureSourceFile(
    'webster.json',
    'https://raw.githubusercontent.com/matthewreagan/WebstersEnglishDictionary/master/dictionary.json'
  );

  if (force || !existsSync(resolve(PACKS_DIR, 'bible-full.json'))) {
    const bStats = buildBiblePack(kjvPath);
    console.log(`Built bible-full.json: ${(bStats.bytes / (1024 * 1024)).toFixed(2)} MB (${bStats.bookCount} books, ${bStats.totalChapters} chapters, ${bStats.totalVerses} verses)`);
  }
  if (force || !existsSync(resolve(PACKS_DIR, 'lexicon-academic.json'))) {
    const lStats = buildLexiconPack(websterPath);
    console.log(`Built lexicon-academic.json: ${(lStats.bytes / (1024 * 1024)).toFixed(2)} MB (${lStats.entryCount} entries)`);
  }
  const pStats = buildLearningPrimersPack();
  console.log(`Built learning-primers.json: ${(pStats.bytes / 1024).toFixed(1)} KB (${pStats.subjectCount} subjects)`);
}

await main();
