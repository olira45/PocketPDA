export type PillarFamily =
  | 'Lexical & Linguistic'
  | 'Factual, Spatial & Temporal'
  | 'Literary & Scholarly Compilations';

export interface KnowledgePillar {
  number: number;
  id: string;
  name: string;
  singular: string;
  family: PillarFamily;
  coreUnit: string;
  primaryPurpose: string;
  distinguishingFeature: string;
  etymology: string;
  anatomy: string;
  history: string;
  offlineAcquisitionHint: string;
  defaultPriorityBook?: string;
}

export const TWENTY_PILLARS: KnowledgePillar[] = [
  {
    number: 1,
    id: 'dictionary',
    name: 'Dictionaries',
    singular: 'Dictionary',
    family: 'Lexical & Linguistic',
    coreUnit: 'Words',
    primaryPurpose: 'Define meaning, spelling, pronunciation, and parts of speech',
    distinguishingFeature: 'Organizes lexical definitions A–Z with syllabification, IPA, and usage labels',
    etymology:
      'Coined c. 1200s by John of Garland as Medieval Latin dictionarius ("book of words"), from Latin dictio ("saying or word").',
    anatomy:
      'Built on Prescriptivism (rules for how language should be used) vs. Descriptivism (how humans actually speak). Entries contain Headword (Lemma), Pronunciation (IPA/respelling), Part of Speech, Inflections, Senses, and Usage Labels.',
    history:
      'Began with Akkadian-Sumerian cuneiform tablets (c. 2300 BCE), Robert Cawdrey (1604), Samuel Johnson (1755), Noah Webster (1828), and the 70-year Oxford English Dictionary.',
    offlineAcquisitionHint:
      'Import your New American Webster’s Handy College Dictionary PDF/EPUB or public-domain GCIDE / Webster’s 1913 text.',
    defaultPriorityBook: "New American Webster's Handy College Dictionary",
  },
  {
    number: 2,
    id: 'thesaurus',
    name: 'Thesauruses',
    singular: 'Thesaurus',
    family: 'Lexical & Linguistic',
    coreUnit: 'Concepts & Synonyms',
    primaryPurpose: 'Start with an idea and find the exact word or shade of meaning',
    distinguishingFeature: 'Maps synonyms, antonyms, hypernyms (broader), and hyponyms (narrower)',
    etymology:
      'From Latin thesaurus and Ancient Greek thēsauros, meaning "treasure, treasury, or storehouse."',
    anatomy:
      'Two main forms: Conceptual / Classification (original Roget’s 6 philosophical classes: Abstract Relations, Space, Matter, Intellect, Volition, Emotion/Morality) and Alphabetical Synonym lists.',
    history:
      'Invented in modern form by Dr. Peter Mark Roget (1852), who organized English words like a biological taxonomy to bring order to language.',
    offlineAcquisitionHint:
      'Import your New American Roget’s College Thesaurus PDF/EPUB or Project Gutenberg’s 1911 Roget’s Thesaurus.',
    defaultPriorityBook: "New American Roget's College Thesaurus",
  },
  {
    number: 3,
    id: 'encyclopedia',
    name: 'Encyclopedias',
    singular: 'Encyclopedia',
    family: 'Lexical & Linguistic',
    coreUnit: 'Subjects & Things',
    primaryPurpose: 'Explain how the real world works with deep factual articles',
    distinguishingFeature: 'World knowledge (atomic numbers, history, mechanisms) rather than just word definitions',
    etymology:
      'From Greek enkyklios paideia ("all-round education" or "circle of learning").',
    anatomy:
      'Operates on Macrostructure (alphabetical or thematic volume order) and Microstructure (Title → Lead Summary → Body Sections → Diagrams → Sources → Cross-References).',
    history:
      'Spans Pliny the Elder, Diderot’s Encyclopédie, the 1911 Encyclopædia Britannica 11th Edition, and modern specialized volumes like Britannica World Religions.',
    offlineAcquisitionHint:
      'Import your Britannica Concise Encyclopedia and Britannica Encyclopedia of World Religions PDFs/EPUBs.',
    defaultPriorityBook: 'Britannica Concise Encyclopedia',
  },
  {
    number: 4,
    id: 'glossary',
    name: 'Glossaries',
    singular: 'Glossary',
    family: 'Lexical & Linguistic',
    coreUnit: 'Jargon & Technical Terms',
    primaryPurpose: 'Decode domain-specific terminology for a single field or manual',
    distinguishingFeature: 'Compact, one-dimensional definitions scoped strictly to one discipline (no general senses)',
    etymology:
      'From Latin glossarium and Greek glōssa ("tongue, language, or obscure/foreign word").',
    anatomy:
      'Usually appended to a textbook, technical standard, or manual. Gives only the domain-specific sense of a word (e.g., "pitch" in aviation means nose angle, ignoring baseball and music).',
    history:
      'Evolved from medieval monks writing interlinear and marginal "glosses" in vernacular languages next to difficult Latin words, later gathered into back-of-book lists.',
    offlineAcquisitionHint:
      'Import technical glossaries (NIST cybersecurity, IUPAC chemistry, FAA aviation, or textbook glossaries) as PDF/TXT.',
  },
  {
    number: 5,
    id: 'lexicon',
    name: 'Lexicons',
    singular: 'Lexicon',
    family: 'Lexical & Linguistic',
    coreUnit: 'Ancient Languages & Single-Author Corpuses',
    primaryPurpose: 'Analyze every surviving usage and root in a classical language or closed corpus',
    distinguishingFeature: 'Deep philological root analysis (e.g., triconsonantal Hebrew roots or all of Shakespeare)',
    etymology:
      'Directly from Ancient Greek lexikon (biblion), "a book of words," from lexis ("speech/word").',
    anatomy:
      'Reserved in scholarship for dead/sacred languages (Ancient Greek LSJ, Biblical Hebrew BDB), single-author corpuses (Shakespeare Lexicon), or cognitive linguistics (the mental lexicon).',
    history:
      'Landmark works include Liddell & Scott’s Greek-English Lexicon (1843) and Brown-Driver-Briggs Hebrew Lexicon (1906).',
    offlineAcquisitionHint:
      'Import public-domain Greek, Latin, Hebrew, or Shakespeare lexicons as PDF/TXT/JSON.',
  },
  {
    number: 6,
    id: 'collocation',
    name: 'Collocation Dictionaries',
    singular: 'Collocation Dictionary',
    family: 'Lexical & Linguistic',
    coreUnit: 'Natural Word Pairings',
    primaryPurpose: 'Show which verbs, adjectives, and prepositions naturally stick together',
    distinguishingFeature: 'Explains why English says "make a mistake" and "heavy rain" instead of "do a mistake" or "strong rain"',
    etymology:
      'From Latin collocare (com- "together" + locare "to place"), popularized via J.R. Firth’s 1957 maxim: "You shall know a word by the company it keeps."',
    anatomy:
      'Organized by base noun or verb, listing habitual adjective, verb, and preposition pairings rather than basic definitions.',
    history:
      'Emerged from corpus linguistics—statistically analyzing hundreds of millions of real sentences to map native speaker phrasing habits.',
    offlineAcquisitionHint:
      'Import collocation PDFs or exported phrase tables for sharper spoken and written phrasing.',
  },
  {
    number: 7,
    id: 'etymology',
    name: 'Etymological Dictionaries',
    singular: 'Etymological Dictionary',
    family: 'Lexical & Linguistic',
    coreUnit: 'Word Ancestors & Roots',
    primaryPurpose: 'Trace a word backward thousands of years across sound changes and meaning shifts',
    distinguishingFeature: 'Follows words back to Proto-Indo-European (*roots) and explains surprises like "salary" (salt) or "disaster" (ill-starred)',
    etymology:
      'From Greek etymologia: etymon ("true sense/original form") + -logia ("study of").',
    anatomy:
      'Maps chronological attestations, language migrations, Grimm’s Law sound shifts, and semantic drift (e.g., "nice" shifting from Latin nescius "ignorant" to "pleasant").',
    history:
      'Pioneered by 19th-century historical linguists including Jacob and Wilhelm Grimm and synthesized in modern reference works.',
    offlineAcquisitionHint:
      'Import etymology reference PDFs, Klein/Skeat public-domain etymological dictionaries, or exported root tables.',
  },
  {
    number: 8,
    id: 'style-guide',
    name: 'Style Guides',
    singular: 'Style Guide',
    family: 'Lexical & Linguistic',
    coreUnit: 'Formatting, Tone & Citation Rules',
    primaryPurpose: 'Enforce clarity, mechanics, and consistency where grammar allows multiple choices',
    distinguishingFeature: 'Settles house rules like Oxford commas, numerals, italics, and APA/MLA/Chicago citations',
    etymology:
      'From Latin stilus (writing instrument), evolving to mean the distinctive manner and mechanics of expression.',
    anatomy:
      'Three sub-genres: Editorial Manuals (Chicago, AP, APA, MLA), Usage/Prose Guides (Strunk & White, Fowler), and Technical/Code Style Guides.',
    history:
      'Codified as modern journalism and university publishing scaled (Chicago Manual of Style in 1906; Strunk’s Elements of Style in 1918).',
    offlineAcquisitionHint:
      'Import Strunk’s 1918 Elements of Style, Purdue OWL PDFs, or technical writing guides.',
  },
  {
    number: 9,
    id: 'almanac',
    name: 'Almanacs',
    singular: 'Almanac',
    family: 'Factual, Spatial & Temporal',
    coreUnit: 'Annual Tables, Astronomy & Statistics',
    primaryPurpose: 'Track a single calendar year of celestial cycles or global demographic/economic facts',
    distinguishingFeature: 'Strictly bound to Time—ephemerides, tides, planting calendars, and annual world statistics',
    etymology:
      'Medieval Latin almanachus (c. 1267), linked to Andalusian Arabic al-manākh ("climate" or "calendar station").',
    anatomy:
      'Two faces: Traditional Farmers’ Almanacs (sun/moon tables, eclipses, weather lore) and Statistical World Almanacs (populations, GDPs, records, leaders).',
    history:
      'Dates to Babylonian clay astronomy tables; popularized in America by Benjamin Franklin’s Poor Richard’s Almanack (1732) and The Old Farmer’s Almanac (1792).',
    offlineAcquisitionHint:
      'Import CIA World Factbook archives, World Almanac PDFs, or astronomical tide/calendar tables.',
  },
  {
    number: 10,
    id: 'atlas',
    name: 'Atlases',
    singular: 'Atlas',
    family: 'Factual, Spatial & Temporal',
    coreUnit: 'Maps, Charts & Visual Plates',
    primaryPurpose: 'Illustrate spatial, geographic, historical, celestial, or anatomical relationships',
    distinguishingFeature: 'Uniformly scaled bound maps—covering Earth, shifting historical borders, starfields, or human anatomy',
    etymology:
      'Coined in 1595 by Gerardus Mercator after mythical astronomer-king Atlas of Mauretania (though cover art linked it in popular imagination to the Titan Atlas).',
    anatomy:
      'Five major types: General Reference, Thematic (e.g., dialect or disease maps), Historical, Celestial/Planetary, and Anatomical (Gray’s / Netter’s).',
    history:
      'First modern uniform atlas was Abraham Ortelius’s Theatrum Orbis Terrarum (1570) in Antwerp.',
    offlineAcquisitionHint:
      'Import historical atlas index PDFs, anatomical reference PDFs, or regional map guides.',
  },
  {
    number: 11,
    id: 'concordance',
    name: 'Concordances',
    singular: 'Concordance',
    family: 'Factual, Spatial & Temporal',
    coreUnit: 'Every Occurrence of a Word in Context',
    primaryPurpose: 'Act as an exhaustive paper Ctrl+F search engine across a foundational text',
    distinguishingFeature: 'Lists every instance of a word with Key Word In Context (KWIC) lines and exact chapter/verse/line citations',
    etymology:
      'From Medieval Latin concordantia ("agreement/harmony"), from con- ("together") + cor ("heart").',
    anatomy:
      'Alphabetical master index mapping each word to every line where it appears, often paired with root-language index numbers (e.g., Strong’s Numbers).',
    history:
      'First built in 1230 CE by 500 Dominican monks under Hugo de Sancto Caro; followed by Cruden’s (1737) and Strong’s Exhaustive Concordance (1890).',
    offlineAcquisitionHint:
      'Import Strong’s Concordance, Shakespeare concordance texts, or use this app’s built-in Concordance mode on any imported book.',
  },
  {
    number: 12,
    id: 'gazetteer',
    name: 'Gazetteers',
    singular: 'Gazetteer',
    family: 'Factual, Spatial & Temporal',
    coreUnit: 'Geographic Place Names & Coordinates',
    primaryPurpose: 'Serve as an A–Z geographical dictionary of cities, rivers, peaks, and historic place names',
    distinguishingFeature: 'Often contains zero maps—focuses on exact lat/lon coordinates, elevation, former names, and administrative hierarchy',
    etymology:
      'From Laurence Echard’s 1692 pocket reference The Gazetteer’s: or Newsman’s Interpreter (named after Venetian news sheets costing one gazzetta).',
    anatomy:
      'Entries include spelling, pronunciation, historical aliases (Istanbul / Constantinople / Byzantium), coordinates, elevation, and local demographics.',
    history:
      'Grew from newsroom directories into massive geographical dictionaries like Columbia Lippincott and open datasets like GeoNames.',
    offlineAcquisitionHint:
      'Import GeoNames CSV/TXT subsets or historical geographical dictionary PDFs.',
  },
  {
    number: 13,
    id: 'anthology',
    name: 'Anthologies',
    singular: 'Anthology',
    family: 'Literary & Scholarly Compilations',
    coreUnit: 'Complete Poems, Stories & Essays',
    primaryPurpose: 'Curate complete literary works from multiple authors around a shared theme or era',
    distinguishingFeature: 'Editor acts as curator defining a genre canon (unlike a Florilegium, prints complete works)',
    etymology:
      'From Greek anthologia ("a gathering of flowers": anthos "flower" + legein "to gather"), inspired by Meleager’s 60 BCE "Garland."',
    anatomy:
      'Editor’s introduction framing the era or theme, followed by complete self-contained poems, short stories, plays, or essays with biographical headnotes.',
    history:
      'Runs from The Greek Anthology to Palgrave’s Golden Treasury (1861) and The Norton Anthology of English Literature.',
    offlineAcquisitionHint:
      'Import open literary anthologies (Oxford Book of English Verse, world literature EPUBs/PDFs).',
  },
  {
    number: 14,
    id: 'compendium',
    name: 'Compendiums',
    singular: 'Compendium',
    family: 'Literary & Scholarly Compilations',
    coreUnit: 'Condensed Technical & Practical Facts',
    primaryPurpose: 'Compress an entire shelf of heavy treatises into one high-density reference digest',
    distinguishingFeature: 'Built for compression and speed—essential formulas, rules, doctrines, or clinical data in one volume',
    etymology:
      'From Latin compendium ("that which is weighed together, a shortening or saving").',
    anatomy:
      'Structured summaries, reference tables, clinical monographs, or rule digests (e.g., pharmaceutical compendiums, IUPAC Gold Book, Catechism Compendium).',
    history:
      'Used for centuries in medicine, law, theology, and engineering whenever practitioners needed fast desk lookup.',
    offlineAcquisitionHint:
      'Import field handbooks, technical standards, medical/engineering compendiums, or condensed rulebooks.',
  },
  {
    number: 15,
    id: 'omnibus',
    name: 'Omnibuses',
    singular: 'Omnibus',
    family: 'Literary & Scholarly Compilations',
    coreUnit: 'Previously Published Standalone Books',
    primaryPurpose: 'Combine a multi-book series or complete character canon under a single cover',
    distinguishingFeature: 'Strict reprint box-set rule: binds previously separate novels, volumes, or comic runs together',
    etymology:
      'From Latin omnibus ("for all/everyone"), adopted from 1820s public horse-drawn buses into late-1920s multi-novel hardcover editions.',
    anatomy:
      'Single-author trilogies (Foundation), character collections (Complete Sherlock Holmes), or 1,000+ page comic-book runs.',
    history:
      'Popularized in Britain in 1928–1929 to offer complete author series affordably in one heavy volume.',
    offlineAcquisitionHint:
      'Import Standard Ebooks or Project Gutenberg complete-works EPUBs/TXTs for instant cross-novel search.',
  },
  {
    number: 16,
    id: 'chrestomathy',
    name: 'Chrestomathies',
    singular: 'Chrestomathy',
    family: 'Literary & Scholarly Compilations',
    coreUnit: 'Graded Language-Learning Passages',
    primaryPurpose: 'Bridge a student from basic grammar into reading real foreign or ancient literature',
    distinguishingFeature: 'Graduated difficulty from simple sentences to complex prose, packed with vowel marks, parsing notes, and a mini-glossary',
    etymology:
      'From Greek khrēstomatheia ("desire for useful learning": khrēstos "useful" + manthanein "to learn").',
    anatomy:
      'Progressive excerpts arranged by syntactic complexity, heavily annotated with grammar scaffolding—or a single-author stylistic sampler (e.g., Mencken Chrestomathy).',
    history:
      'Mastered by 19th-century philologists teaching Arabic, Sanskrit, Ancient Egyptian, Gothic, and Russian.',
    offlineAcquisitionHint:
      'Import public-domain language chrestomathies or author samplers from Internet Archive PDFs/TXTs.',
  },
  {
    number: 17,
    id: 'florilegium',
    name: 'Florilegia (Florilegium)',
    singular: 'Florilegium',
    family: 'Literary & Scholarly Compilations',
    coreUnit: 'Short Quotes, Maxims & Extracts',
    primaryPurpose: 'Collect bite-sized wisdom (sententiae) plucked from huge treatises by topic',
    distinguishingFeature: 'Latin twin of Anthology, but preserves punchy 2–4 sentence excerpts rather than full works',
    etymology:
      'Direct Latin translation of anthology: flos/floris ("flower") + legere ("to gather").',
    anatomy:
      'Thematic headings ("On Anger", "On Justice", "On Memory") housing thousands of concise philosophical, classical, or theological quotations.',
    history:
      'From the 5th-century Florilegium of Stobaeus (which saved lost Greek plays) and 1306 Manipulus Florum to modern commonplace books and Bartlett’s Quotations.',
    offlineAcquisitionHint:
      'Import commonplace quote files, Bartlett’s Familiar Quotations, or your own notes TXT/MD.',
  },
  {
    number: 18,
    id: 'reader',
    name: 'Readers',
    singular: 'Reader',
    family: 'Literary & Scholarly Compilations',
    coreUnit: 'Primary-Source Excerpts & Study Framing',
    primaryPurpose: 'Serve as a structured course or progressive literacy companion using original texts',
    distinguishingFeature: 'Replaces textbook summaries with landmark primary essays paired with editor intros and discussion prompts',
    etymology:
      'From Old English rǣdere, evolving in 19th-century education to mean a graded reading book or university primary-source packet.',
    anatomy:
      'Two types: Elementary Graded Readers (McGuffey’s Eclectic Readers) and University Course / Portable Author Readers (e.g., Viking Portable Readers).',
    history:
      'McGuffey’s Readers (1836) sold over 120 million copies; modern seminars rely on thematic primary-source readers.',
    offlineAcquisitionHint:
      'Import OER course reader PDFs or classic McGuffey / philosophical primary-source readers.',
  },
  {
    number: 19,
    id: 'miscellany',
    name: 'Miscellanies',
    singular: 'Miscellany',
    family: 'Literary & Scholarly Compilations',
    coreUnit: 'Eclectic Genres, Trivia & Oddities',
    primaryPurpose: 'Delight and surprise through an intentionally varied curiosity cabinet of unrelated items',
    distinguishingFeature: 'Deliberately lacks a single unifying theme—mixes poetry, satire, science notes, and eccentric lists',
    etymology:
      'From Latin miscellanea ("mixed hash/stew" fed to Roman gladiators), from miscere ("to mix").',
    anatomy:
      'Heterogeneous sequence of short entries ranging from essays and verse to unusual measurements, historical oddities, and logic puzzles.',
    history:
      'Spanning Tottel’s Miscellany (1557), 18th-century monthly miscellanies (ancestors of magazines), and Schott’s Original Miscellany (2002).',
    offlineAcquisitionHint:
      'Import Tottel’s Miscellany, Harleian Miscellany, or personal curiosity/trivia notebooks.',
  },
  {
    number: 20,
    id: 'festschrift',
    name: 'Festschrifts',
    singular: 'Festschrift',
    family: 'Literary & Scholarly Compilations',
    coreUnit: 'Original Tribute Research Papers',
    primaryPurpose: 'Honor a living, retiring scholar with new papers written by their students and peers',
    distinguishingFeature: 'Prepared in secret for a living scholar (a memorial for a deceased scholar becomes a Gedenkschrift)',
    etymology:
      'German loanword: Fest ("celebration/festival") + Schrift ("writing/publication") — literally "Celebration-Writing" (Latin: Liber Amicorum).',
    anatomy:
      'Opens with a Tabula Gratulatoria (list of congratulating scholars), 15–30 original research essays, and closes with the honoree’s complete Master Bibliography.',
    history:
      'A classic university tradition where landmark discoveries (including Stephen Hawking’s 1979 black-hole paper for Bryce DeWitt) sometimes first appear.',
    offlineAcquisitionHint:
      'Import open-access DOAB / OAPEN Festschrift PDFs for deep academic specialty topics.',
  },
];

export const PILLAR_FAMILIES: PillarFamily[] = [
  'Lexical & Linguistic',
  'Factual, Spatial & Temporal',
  'Literary & Scholarly Compilations',
];
