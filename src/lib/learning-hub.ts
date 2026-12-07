export type SubjectId = 'math' | 'english' | 'history' | 'science' | 'philosophy' | 'religion';

export interface SubjectResource {
  title: string;
  provider: string;
  url: string;
  summary: string;
}

export interface SubjectCenter {
  id: SubjectId;
  title: string;
  shortTitle: string;
  tagline: string;
  color: string;
  tagSlug: string;
  topics: string[];
  starterGuide: string;
  prompts: string[];
  resources: SubjectResource[];
}

export const SUBJECT_CENTERS: SubjectCenter[] = [
  {
    id: 'math',
    title: 'Mathematics',
    shortTitle: 'Math',
    tagline: 'Algebra, Calculus, Linear Algebra, Statistics & Proofs',
    color: '#3d6d7a',
    tagSlug: 'math',
    topics: ['Foundations & Precalculus', 'Single & Multivariable Calculus', 'Linear Algebra', 'Probability & Statistics', 'Proof Techniques'],
    starterGuide:
      'Active problem-solving beats passive reading: write out every theorem assumption, work 3 representative problems by hand on InkPad, and verify edge cases.',
    prompts: [
      'Walk me through a step-by-step practice problem in calculus or linear algebra.',
      'Explain the intuition behind derivatives, integrals, or eigenvalues simply.',
      'Give me 3 conceptual self-test questions on probability and proof structure.',
    ],
    resources: [
      { title: 'OpenStax Mathematics Textbooks', provider: 'OpenStax', url: 'https://openstax.org/subjects/math', summary: 'Peer-reviewed free college textbooks from Algebra to Calculus Vol. 3.' },
      { title: 'Mathematics LibreTexts', provider: 'LibreTexts', url: 'https://math.libretexts.org/', summary: 'Open-access modular textbooks, proofs, and worked examples.' },
      { title: 'MIT OpenCourseWare Math', provider: 'MIT OCW', url: 'https://ocw.mit.edu/search/?d=Mathematics', summary: 'Full lecture notes, problem sets, and exams.' },
      { title: 'OER Commons Mathematics', provider: 'OER Commons', url: 'https://oercommons.org/curated-collections/402', summary: 'Curated open educational math exercises and modules.' },
    ],
  },
  {
    id: 'english',
    title: 'English & Literature / Language Arts',
    shortTitle: 'English',
    tagline: 'Rhetoric, Composition, World Literature, Grammar & Multilingual Fluency',
    color: '#8c6d46',
    tagSlug: 'english',
    topics: ['Rhetoric & Clear Prose', 'Close Reading & Motif Analysis', 'Essay Structure & Evidence', 'Classical & Modern Literature', 'Grammar & Style'],
    starterGuide:
      'Strong writing unites clarity with rhythm: state your thesis plainly, anchor every claim in textual evidence, and read paragraphs aloud to test cadence.',
    prompts: [
      'Help me structure an analytical essay thesis with counterargument.',
      'Give me a close-reading checklist for poetry and literary prose.',
      'Drill me on rhetorical devices and concise academic style.',
    ],
    resources: [
      { title: 'OpenStax Writing Guide with Handbook', provider: 'OpenStax', url: 'https://openstax.org/details/books/writing-guide', summary: 'College composition, rhetoric, research, and MLA/APA documentation.' },
      { title: 'Humanities LibreTexts', provider: 'LibreTexts', url: 'https://human.libretexts.org/', summary: 'Open literature, composition, and language arts texts.' },
      { title: 'Project Gutenberg Open Archive', provider: 'Project Gutenberg', url: 'https://www.gutenberg.org/', summary: 'Over 70,000 free classic books and primary literary works.' },
      { title: 'Purdue OWL Writing Lab', provider: 'Purdue OWL', url: 'https://owl.purdue.edu/owl/purdue_owl.html', summary: 'Grammar, citation, and academic writing guides.' },
    ],
  },
  {
    id: 'history',
    title: 'History & Political Science',
    shortTitle: 'History & PoliSci',
    tagline: 'World Civilizations, Constitutional Governance, Diplomacy & Primary Sources',
    color: '#6b4f70',
    tagSlug: 'history',
    topics: ['Primary Source Criticism', 'Constitutional & Civic Institutions', 'Comparative Politics', 'International Relations & Peace', 'Historical Chronology'],
    starterGuide:
      'Interrogate every source with context: Who wrote it, for what audience, under what pressures, and how do corroborating records test their claims?',
    prompts: [
      'Compare realist, liberal, and peace-studies frameworks in political science.',
      'Give me a 5-point framework to evaluate a historical primary source.',
      'Quiz me on major constitutional principles and historical turning points.',
    ],
    resources: [
      { title: 'OpenStax U.S. & World History + Government', provider: 'OpenStax', url: 'https://openstax.org/subjects/humanities', summary: 'Free peer-reviewed History and American Government textbooks.' },
      { title: 'Social Sciences LibreTexts', provider: 'LibreTexts', url: 'https://socialsci.libretexts.org/', summary: 'Political science, civics, and historical methods.' },
      { title: 'Internet History Sourcebooks', provider: 'Fordham Open Archive', url: 'https://sourcebooks.fordham.edu/', summary: 'Primary historical documents from antiquity to modern history.' },
      { title: 'Avalon Project Primary Documents', provider: 'Yale Law Open Archive', url: 'https://avalon.law.yale.edu/', summary: 'Treaties, constitutions, and diplomatic records.' },
    ],
  },
  {
    id: 'science',
    title: 'Science (All Sciences)',
    shortTitle: 'Science',
    tagline: 'Physics, Chemistry, Biology, Earth & Space, and Empirical Inquiry',
    color: '#45695a',
    tagSlug: 'science',
    topics: ['Scientific Method & Experimental Design', 'Physics & Mechanics', 'Chemistry & Stoichiometry', 'Cellular & Organismal Biology', 'Earth & Environmental Systems'],
    starterGuide:
      'Track units, conservation laws, and falsifiable hypotheses: draw the system boundary first before plugging numbers into any formula.',
    prompts: [
      'Explain a core concept in physics, chemistry, or biology with an everyday analogy.',
      'Help me design a clear lab hypothesis, controls, and variables.',
      'Quiz me on scientific laws, energy conservation, or cellular processes.',
    ],
    resources: [
      { title: 'OpenStax Sciences (Bio, Chem, Physics, Astronomy)', provider: 'OpenStax', url: 'https://openstax.org/subjects/science', summary: 'Complete college-grade textbooks across all natural sciences.' },
      { title: 'Chemistry, Physics & Bio LibreTexts', provider: 'LibreTexts', url: 'https://chem.libretexts.org/', summary: 'Open-access science texts, lab guides, and interactive problems.' },
      { title: 'PhET Interactive Simulations', provider: 'CU Boulder', url: 'https://phet.colorado.edu/', summary: 'Free interactive physics, chemistry, biology, and math sims.' },
      { title: 'OER Commons STEM Hub', provider: 'OER Commons', url: 'https://oercommons.org/', summary: 'Open STEM lab modules and inquiry lessons.' },
    ],
  },
  {
    id: 'philosophy',
    title: 'Philosophy',
    shortTitle: 'Philosophy',
    tagline: 'Logic, Epistemology, Ethics, Metaphysics, Virtue & Existential Inquiry',
    color: '#576075',
    tagSlug: 'philosophy',
    topics: ['Formal & Informal Logic', 'Epistemology & Truth', 'Virtue Ethics (Prudence, Justice, Fortitude, Temperance)', 'Kierkegaard & Existential Responsibility', 'Philosophy of Peace & Justice'],
    starterGuide:
      'State the opposing argument in its strongest possible form (steelmanning) before evaluating premises, logical validity, and lived implications.',
    prompts: [
      'Explain Kierkegaard’s Neighbor-Love and how blind spots affect moral judgment.',
      'Break down the Four Cardinal Virtues and how they strengthen daily decisions.',
      'Quiz me on logical fallacies, deductive validity, and ethical frameworks.',
    ],
    resources: [
      { title: 'Stanford Encyclopedia of Philosophy', provider: 'SEP (Open Archive)', url: 'https://plato.stanford.edu/', summary: 'Scholarly peer-reviewed reference across every branch of philosophy.' },
      { title: 'Introduction to Philosophy Series', provider: 'Rebus / OER Commons', url: 'https://press.rebus.community/intro-to-phil-ethics/', summary: 'Open textbooks on Ethics, Logic, Epistemology, and Mind.' },
      { title: 'Internet Encyclopedia of Philosophy', provider: 'IEP', url: 'https://iep.utm.edu/', summary: 'Clear, accessible peer-reviewed articles on thinkers and arguments.' },
      { title: 'Humanities LibreTexts Philosophy', provider: 'LibreTexts', url: 'https://human.libretexts.org/Bookshelves/Philosophy', summary: 'Open philosophy textbooks and primary readings.' },
    ],
  },
  {
    id: 'religion',
    title: 'Religious Studies',
    shortTitle: 'Religious Studies',
    tagline: 'Christ-Centered Scripture, Comparative Traditions, Peace Studies & A Living Faith',
    color: '#a66854',
    tagSlug: 'religion',
    topics: ['Biblical Theology & Redemptive Arc', 'Law, Prophets & Fulfillment in Christ', 'A Living Faith (v3.4) & Orthopraxy', 'Comparative Traditions & Interfaith Respect', 'Peacebuilding & The Art of Love'],
    starterGuide:
      'Study texts faithfully in their historical-literary context while connecting doctrine to orthopraxy—love of God, love of neighbor, and the 1% daily walk.',
    prompts: [
      'Connect Isaiah and Jeremiah’s prophecies to Jesus’ fulfillment in Matthew 5:17.',
      'Review the key themes of A Living Faith (v3.4): Orthopraxy, Cosmic Asymmetry, Providence, and Entry #63.',
      'Compare how Christian neighbor-love engages other traditions with respect and clarity.',
    ],
    resources: [
      { title: 'Christian Classics Ethereal Library', provider: 'CCEL Archive', url: 'https://www.ccel.org/', summary: 'Open archive of Augustine, Aquinas, Kierkegaard, and classic theology.' },
      { title: 'Sefaria Open Text Library', provider: 'Sefaria', url: 'https://www.sefaria.org/', summary: 'Bilingual Hebrew Scriptures and historical commentary archive.' },
      { title: 'Sacred Texts & Comparative Archive', provider: 'OER Commons', url: 'https://oercommons.org/', summary: 'Open-access religious studies syllabi and comparative peace studies.' },
      { title: 'BibleHub Study & Interlinear', provider: 'BibleHub', url: 'https://biblehub.com/', summary: 'Cross-references, concordances, and Greek/Hebrew word study.' },
    ],
  },
];

const SUBJECT_BOOK_MAP_KEY = 'pocket-library-subject-books-v1';

export function loadSubjectBookMap(): Record<string, SubjectId> {
  try {
    const raw = localStorage.getItem(SUBJECT_BOOK_MAP_KEY);
    return raw ? (JSON.parse(raw) as Record<string, SubjectId>) : {};
  } catch {
    return {};
  }
}

export function saveSubjectBookMap(map: Record<string, SubjectId>): void {
  try {
    localStorage.setItem(SUBJECT_BOOK_MAP_KEY, JSON.stringify(map));
  } catch {}
}

export function assignBookToSubject(bookId: string, subject: SubjectId | null): Record<string, SubjectId> {
  const map = loadSubjectBookMap();
  if (subject) map[bookId] = subject;
  else delete map[bookId];
  saveSubjectBookMap(map);
  return { ...map };
}
