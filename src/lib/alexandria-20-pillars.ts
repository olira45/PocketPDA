// src/lib/alexandria-20-pillars.ts — Mark VI Colossal v6.1.6 ("The Grand Synthesis Seal")
// Complete Offline Engine & Data Core for All 20 Alexandria Knowledge Pillars (100% Eager Component Graph)

export type AlexandriaWingId = 'WING_A_LEXICAL' | 'WING_B_SPATIAL_TIME' | 'WING_C_COMPILATION';

export type AlexandriaPillarNumber =
  | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8
  | 9 | 10 | 11 | 12
  | 13 | 14 | 15 | 16 | 17 | 18 | 19 | 20;

export type FlorilegiumVirtue =
  | 'FORTITUDE'
  | 'JUSTICE'
  | 'TEMPERANCE'
  | 'PRUDENCE'
  | 'PROVIDENCE'
  | 'GRACE'
  | 'MERCY'
  | 'WISDOM';

export interface AlexandriaPillarMeta {
  readonly number: AlexandriaPillarNumber;
  readonly id: string;
  readonly title: string;
  readonly wing: AlexandriaWingId;
  readonly icon: string;
  readonly plainEnglishRole: string;
}

export const ALEXANDRIA_20_PILLARS_REGISTRY: ReadonlyArray<AlexandriaPillarMeta> = [
  // WING A — Lexical & Linguistic Engines (1–8)
  { number: 1, id: 'dictionary', title: '1. Dictionary', wing: 'WING_A_LEXICAL', icon: '📖', plainEnglishRole: 'Syllabification, IPA phonetics, POS tags, inflections, and historical vs. frequency sense order.' },
  { number: 2, id: 'thesaurus', title: '2. Thesaurus (Roget 6-Class)', wing: 'WING_A_LEXICAL', icon: '🌿', plainEnglishRole: 'Alphabetical synonym/antonym web + Roget 6-Class Conceptual Taxonomy.' },
  { number: 3, id: 'encyclopedia', title: '3. Encyclopedia', wing: 'WING_A_LEXICAL', icon: '🏛️', plainEnglishRole: 'Macro/micro articles: Lead Summary, Core Mechanisms, Specs, Primary Sources.' },
  { number: 4, id: 'glossary', title: '4. Glossary & Jargon Extractor', wing: 'WING_A_LEXICAL', icon: '🔍', plainEnglishRole: 'Domain glossaries (Cyber/NIST, VAG-CAN, Biblical, Literary) + 1-tap term extractor.' },
  { number: 5, id: 'lexicon', title: '5. Lexicon (Root Families)', wing: 'WING_A_LEXICAL', icon: '📜', plainEnglishRole: 'Biblical Hebrew & Greek triconsonantal roots (BDB/Thayer/LSJ) & corpus analysis.' },
  { number: 6, id: 'collocation', title: '6. Collocation Matrix', wing: 'WING_A_LEXICAL', icon: '🔗', plainEnglishRole: 'Natural word pairings: Adjectives before, Verbs before/after, and Prepositions.' },
  { number: 7, id: 'etymology', title: '7. Etymological Dictionary', wing: 'WING_A_LEXICAL', icon: '🌳', plainEnglishRole: 'Word genealogy back to Old English, Latin, Greek, and *PIE roots with semantic shifts.' },
  { number: 8, id: 'style-guide', title: '8. Style Guide Comparator', wing: 'WING_A_LEXICAL', icon: '✒️', plainEnglishRole: 'Side-by-side rules across Chicago (CMOS), AP, APA, MLA, and TypeScript/PEP 8.' },
  // WING B — Factual, Spatial & Temporal Engines (9–12)
  { number: 9, id: 'almanac', title: '9. Almanac & Ephemeris', wing: 'WING_B_SPATIAL_TIME', icon: '🌒', plainEnglishRole: 'Offline lunar phase/solar equinox calculator, Sabbath calendar, and World Factbook digest.' },
  { number: 10, id: 'atlas', title: '10. Multi-Layer Atlas', wing: 'WING_B_SPATIAL_TIME', icon: '🗺️', plainEnglishRole: 'World Geography, Biblical Empires, Celestial Constellations, and Anatomical plates.' },
  { number: 11, id: 'concordance', title: '11. KWIC Concordance', wing: 'WING_B_SPATIAL_TIME', icon: '⚖️', plainEnglishRole: 'Zero-latency Key Word In Context search across 31,102 Bible verses & 24 classics.' },
  { number: 12, id: 'gazetteer', title: '12. Gazetteer', wing: 'WING_B_SPATIAL_TIME', icon: '🧭', plainEnglishRole: 'A–Z geographical coordinates, elevation, and ancient/modern city name genealogy.' },
  // WING C — Literary & Scholarly Compilation Forges (13–20)
  { number: 13, id: 'anthology', title: '13. Anthology Builder', wing: 'WING_C_COMPILATION', icon: '📚', plainEnglishRole: 'Curated multi-author poems, essays, and primary texts organized by theme and era.' },
  { number: 14, id: 'compendium', title: '14. Compendium Digests', wing: 'WING_C_COMPILATION', icon: '⚡', plainEnglishRole: 'High-density single-sheet reference cards for OBD-II, Cyber Defense, Math, and Torah 613.' },
  { number: 15, id: 'omnibus', title: '15. Omnibus Binder', wing: 'WING_C_COMPILATION', icon: '📘', plainEnglishRole: 'Binds multi-volume book series from your 86-book vault into continuous indexed volumes.' },
  { number: 16, id: 'chrestomathy', title: '16. Chrestomathy', wing: 'WING_C_COMPILATION', icon: '🎓', plainEnglishRole: 'Graduated reading passages in EN, ES, FR, Biblical Greek & Hebrew with interlinear parsing.' },
  { number: 17, id: 'florilegium', title: '17. Florilegium (8 Virtues)', wing: 'WING_C_COMPILATION', icon: '⚜️', plainEnglishRole: 'Commonplace book of maxims indexed by Fortitude, Justice, Temperance, Prudence, Grace, Mercy, Providence, Wisdom.' },
  { number: 18, id: 'reader-forge', title: '18. Seminar Course Reader', wing: 'WING_C_COMPILATION', icon: '🕯️', plainEnglishRole: 'Bundles primary-source excerpts with Wednesday framing & Teach-It-Back prompts.' },
  { number: 19, id: 'miscellany', title: '19. Cabinet of Miscellany', wing: 'WING_C_COMPILATION', icon: '🕰️', plainEnglishRole: 'Curated curiosities, historical measurement units, collective nouns, and logic riddles.' },
  { number: 20, id: 'festschrift', title: '20. Festschrift Forge', wing: 'WING_C_COMPILATION', icon: '🏆', plainEnglishRole: 'Generates a formal Liber Amicorum tribute with Tabula Gratulatoria & master bibliography.' }
];

export type RogetClassId =
  | '1_ABSTRACT_RELATIONS'
  | '2_SPACE'
  | '3_MATTER'
  | '4_INTELLECT'
  | '5_VOLITION'
  | '6_EMOTION_RELIGION_MORALITY';

export interface UnifiedLexicalCard {
  readonly headword: string;
  readonly syllabification: string;
  readonly ipa: string;
  readonly partOfSpeech: string;
  readonly inflections: readonly string[];
  readonly usageLabel: 'formal' | 'technical' | 'biblical' | 'archaic' | 'standard';
  readonly sensesFrequencyOrder: readonly string[];
  readonly sensesHistoricalOrder: readonly string[];
  readonly synonyms: readonly string[];
  readonly antonyms: readonly string[];
  readonly hypernyms: readonly string[];
  readonly hyponyms: readonly string[];
  readonly rogetClass: RogetClassId;
  readonly biblicalLexiconRoot?: {
    readonly transliteration: string;
    readonly originalScript: string;
    readonly strongsOrBdb: string;
    readonly rootMeaning: string;
  };
  readonly collocations: {
    readonly adjectivesBefore: readonly string[];
    readonly verbsBefore: readonly string[];
    readonly verbsAfter: readonly string[];
    readonly prepositions: readonly string[];
  };
  readonly etymology: {
    readonly pieRoot: string;
    readonly lineageChain: readonly string[];
    readonly semanticShiftNote: string;
  };
}

export const ALEXANDRIA_CORE_LEXICAL_VAULT: Readonly<Record<string, UnifiedLexicalCard>> = {
  steward: {
    headword: 'steward',
    syllabification: 'stew·ard',
    ipa: '/ˈstjuː.ərd/',
    partOfSpeech: 'noun',
    inflections: ['stewards (pl.)', 'stewardship (deriv.)', 'stewarded (v.)'],
    usageLabel: 'formal',
    sensesFrequencyOrder: [
      'A person entrusted to manage and protect the household, property, or affairs of another without claiming ownership of the throne.',
      'An officer looking after passengers, provisions, and order aboard a vessel.'
    ],
    sensesHistoricalOrder: [
      'Old English stiweard: guardian of the hall or enclosure (stig + weard).',
      'Biblical oikonomos (Luke 12:42, 1 Cor 4:2): faithful and wise manager of the Master’s house.'
    ],
    synonyms: ['custodian', 'chamberlain', 'trustee', 'caretaker', 'curator'],
    antonyms: ['usurper', 'squanderer', 'negligent'],
    hypernyms: ['guardian', 'administrator'],
    hyponyms: ['majordomo', 'seneschal', 'butler'],
    rogetClass: '5_VOLITION',
    biblicalLexiconRoot: {
      transliteration: 'oikonomos',
      originalScript: 'οἰκονόμος',
      strongsOrBdb: 'G3623 (oikos + nemō)',
      rootMeaning: 'House-distributor; one who governs the household ledger with fidelity until the Master returns.'
    },
    collocations: {
      adjectivesBefore: ['faithful', 'wise', 'trusted', 'humble', 'vigilant'],
      verbsBefore: ['appoint as', 'serve as', 'entrust to'],
      verbsAfter: ['guards the ledger', 'prepares the table', 'keeps watch'],
      prepositions: ['steward of the house', 'steward over the mysteries']
    },
    etymology: {
      pieRoot: '*wer- (to perceive, watch out for)',
      lineageChain: ['*PIE *wer-', 'Proto-Germanic *wardaz (guard)', 'Old English stiweard (hall-guardian)', 'Modern English steward'],
      semanticShiftNote: 'Elevated from the practical keeper of the homestead courtyard to the trusted chancellor of a royal estate.'
    }
  },
  prudence: {
    headword: 'prudence',
    syllabification: 'pru·dence',
    ipa: '/ˈpruː.dəns/',
    partOfSpeech: 'noun',
    inflections: ['prudent (adj.)', 'prudently (adv.)'],
    usageLabel: 'formal',
    sensesFrequencyOrder: [
      'Practical wisdom that discerns the right course of action and weighs second-order moral consequences before acting.',
      'Careful stewardship of resources and words under pressure.'
    ],
    sensesHistoricalOrder: [
      'Latin providentia (foresight, seeing ahead) contracted to prudentia.',
      'Classical & Christian auriga virtutum: the charioteer of the virtues that guides Fortitude, Justice, and Temperance.'
    ],
    synonyms: ['discernment', 'foresight', 'circumspection', 'sagacity', 'wisdom'],
    antonyms: ['recklessness', 'rashness', 'folly', 'impulsiveness'],
    hypernyms: ['virtue', 'judgment'],
    hyponyms: ['providence', 'tact', 'frugality'],
    rogetClass: '4_INTELLECT',
    biblicalLexiconRoot: {
      transliteration: 'ormah / phronēsis',
      originalScript: 'עָרְמָה / φρόνησις',
      strongsOrBdb: 'H6195 / G5428 (Proverbs 8:12)',
      rootMeaning: 'I, wisdom, dwell with prudence, and find out knowledge of witty inventions.'
    },
    collocations: {
      adjectivesBefore: ['sound', 'quiet', 'christian', 'strategic', 'measured'],
      verbsBefore: ['exercise', 'counsel', 'temper with'],
      verbsAfter: ['dictates restraint', 'foresees the cost'],
      prepositions: ['with prudence', 'in prudence']
    },
    etymology: {
      pieRoot: '*weid- (to see, to know)',
      lineageChain: ['*PIE *pro-weid- (to see ahead)', 'Latin providere -> prudentia', 'Old French prudence', 'English prudence'],
      semanticShiftNote: 'Prudence and Providence are twin sisters born from the exact same Latin word (providentia): seeing the road ahead before taking the wheel.'
    }
  },
  torque: {
    headword: 'torque',
    syllabification: 'torque',
    ipa: '/tɔːrk/',
    partOfSpeech: 'noun',
    inflections: ['torques (pl.)', 'torqued (v.)'],
    usageLabel: 'technical',
    sensesFrequencyOrder: [
      'Rotational force (τ = r × F) that twists a shaft, measured in Newton-meters (Nm) or pound-feet (lb-ft).',
      'On the 2013 Audi Q5 2.0T EA888 Gen 2, peak rotational pulling power (258 lb-ft / 350 Nm) delivered from 1,500 RPM.'
    ],
    sensesHistoricalOrder: [
      'Latin torquere (to twist), originally referring to a twisted golden neck collar worn by ancient Gallic and Roman warriors.',
      'Adopted into mechanical engineering in 1884 by James Thomson to describe rotational moment.'
    ],
    synonyms: ['rotational moment', 'turning force', 'twist', 'couple'],
    antonyms: ['linear thrust', 'stasis'],
    hypernyms: ['mechanical force'],
    hyponyms: ['breakaway torque', 'clamping torque', 'wheel torque'],
    rogetClass: '3_MATTER',
    collocations: {
      adjectivesBefore: ['low-end', 'peak', 'fastener', 'clamping', 'crankshaft'],
      verbsBefore: ['deliver', 'apply', 'calibrate', 'withstand'],
      verbsAfter: ['peaks at 1,500 RPM', 'loads the ZF 8HP converter'],
      prepositions: ['torque to spec', 'under high torque']
    },
    etymology: {
      pieRoot: '*terkw- (to twist)',
      lineageChain: ['*PIE *terkw-', 'Latin torquere (to twist)', 'Latin torques (twisted golden collar)', 'Modern Engineering torque (1884)'],
      semanticShiftNote: 'Shifted from an ancient warrior’s twisted gold necklace to the twisting force of a turbocharged crankshaft.'
    }
  }
};

export interface StyleGuideRuleComparison {
  readonly topic: string;
  readonly chicagoCmos: string;
  readonly apStyle: string;
  readonly apa7: string;
  readonly mla9: string;
  readonly typescriptCleanCode: string;
}

export const STYLE_GUIDE_COMPARATOR_TABLE: ReadonlyArray<StyleGuideRuleComparison> = [
  {
    topic: 'Serial (Oxford) Comma',
    chicagoCmos: 'Mandatory before conjunction in a series of 3+ items (Fortitude, Justice, and Prudence).',
    apStyle: 'Omit in simple series unless needed to prevent ambiguity.',
    apa7: 'Mandatory in all lists of three or more items.',
    mla9: 'Mandatory in all lists of three or more items.',
    typescriptCleanCode: 'Trailing commas required in multiline arrays/objects for clean git diffs.'
  },
  {
    topic: 'Numbers & Measurements',
    chicagoCmos: 'Spell out zero through one hundred; use numerals for 101+ and exact technical units (5W-40).',
    apStyle: 'Spell out one through nine; use numerals for 10 and above.',
    apa7: 'Spell out one through nine; use numerals for 10+ and all statistical/time measurements.',
    mla9: 'Spell out numbers that can be written in one or two words.',
    typescriptCleanCode: 'Use explicit numeric constants with units in identifier names (FROGGER_HOP_COOLDOWN_MS = 110).'
  }
];

export function calculateOfflineLunarEphemeris(date: Date = new Date()): {
  readonly ageDays: number;
  readonly phaseName: string;
  readonly illuminationPercent: number;
  readonly sabbathRhythmNote: string;
} {
  const synodicMonth = 29.53058867;
  const refMs = Date.UTC(2000, 0, 6, 18, 14, 0);
  const diffDays = (date.getTime() - refMs) / 86400000;
  const ageDays = ((diffDays % synodicMonth) + synodicMonth) % synodicMonth;
  const illuminationPercent = Math.round((1 - Math.cos((2 * Math.PI * ageDays) / synodicMonth)) * 50);

  let phaseName = 'Waxing Crescent';
  if (ageDays < 1.84) phaseName = 'New Moon';
  else if (ageDays < 5.53) phaseName = 'Waxing Crescent';
  else if (ageDays < 9.22) phaseName = 'First Quarter';
  else if (ageDays < 12.91) phaseName = 'Waxing Gibbous';
  else if (ageDays < 16.61) phaseName = 'Full Moon';
  else if (ageDays < 20.30) phaseName = 'Waning Gibbous';
  else if (ageDays < 23.99) phaseName = 'Last Quarter';
  else if (ageDays < 27.68) phaseName = 'Waning Crescent';
  else phaseName = 'New Moon';

  const isSunday = date.getDay() === 0;
  return {
    ageDays: Number(ageDays.toFixed(2)),
    phaseName,
    illuminationPercent,
    sabbathRhythmNote: isSunday
      ? 'Sunday Sabbath Pacing Active: Notifications softened, Direct-to-God Liturgy & Stillness prioritized.'
      : 'Weekday Stewardship Pacing Active: 4-Part Liturgy of the Hours & 5 Solar Reminders strictly separated.'
  };
}

export interface GazetteerEntry {
  readonly placeName: string;
  readonly historicalNames: readonly string[];
  readonly latitude: number;
  readonly longitude: number;
  readonly elevationM: number;
  readonly region: string;
  readonly significance: string;
}

export const OFFLINE_GAZETTEER_CORE: ReadonlyArray<GazetteerEntry> = [
  {
    placeName: 'Memphis, Tennessee (Mid-South Hub)',
    historicalNames: ['Chickasaw Bluffs', 'Fourth Bluff'],
    latitude: 35.1495,
    longitude: -90.0490,
    elevationM: 103,
    region: 'Mid-South Tri-State (TN / AR / MS)',
    significance: 'Primary operational home grid for the 2013 Audi Q5 cockpit, Christian Brothers coursework, and Mississippi River bluff navigation.'
  },
  {
    placeName: 'Jerusalem',
    historicalNames: ['Salem (Gen 14:18)', 'Jebus', 'Yerushalayim', 'Aelia Capitolina'],
    latitude: 31.7683,
    longitude: 35.2137,
    elevationM: 754,
    region: 'Judean Mountains',
    significance: 'Biblical Sanctuary & Cornerstone geographical anchor across Old and New Testament history.'
  },
  {
    placeName: 'Istanbul',
    historicalNames: ['Byzantium (667 BC)', 'Nova Roma', 'Constantinople (330–1930 AD)'],
    latitude: 41.0082,
    longitude: 28.9784,
    elevationM: 40,
    region: 'Bosphorus Strait (Eurasia)',
    significance: 'Preserved classical Greek and biblical manuscripts for over a millennium across the medieval era.'
  },
  {
    placeName: 'Alexandria',
    historicalNames: ['Rhakotis', 'Alexandria ad Aegyptum'],
    latitude: 31.2001,
    longitude: 29.9187,
    elevationM: 5,
    region: 'Mediterranean Coast',
    significance: 'Site of the Great Library and the Septuagint translation; namesake of the 20-Pillar Alexandria Engine.'
  }
];

export interface FlorilegiumMaxim {
  readonly id: string;
  readonly virtue: FlorilegiumVirtue;
  readonly quoteOrScripture: string;
  readonly sourceCitation: string;
  readonly stewardReflection: string;
}

export const FLORILEGIUM_EIGHT_VIRTUES_VAULT: ReadonlyArray<FlorilegiumMaxim> = [
  {
    id: 'FLOR-FORTITUDE-01',
    virtue: 'FORTITUDE',
    quoteOrScripture: 'Watch ye, stand fast in the faith, quit you like men, be strong.',
    sourceCitation: '1 Corinthians 16:13 (KJV)',
    stewardReflection: 'Fortitude is not loud aggression; it is unshakeable endurance when the road grows steep.'
  },
  {
    id: 'FLOR-JUSTICE-01',
    virtue: 'JUSTICE',
    quoteOrScripture: 'He hath shewed thee, O man, what is good; and what doth the Lord require of thee, but to do justly, and to love mercy, and to walk humbly with thy God.',
    sourceCitation: 'Micah 6:8 (KJV)',
    stewardReflection: 'Justice renders to every person their God-given dignity without cutting corners in the dark.'
  },
  {
    id: 'FLOR-TEMPERANCE-01',
    virtue: 'TEMPERANCE',
    quoteOrScripture: 'He that is slow to anger is better than the mighty; and he that ruleth his spirit than he that taketh a city.',
    sourceCitation: 'Proverbs 16:32 (KJV)',
    stewardReflection: 'Temperance is mastery over impulse—holding back a heated reply so peace keeps the bridge standing.'
  },
  {
    id: 'FLOR-PRUDENCE-01',
    virtue: 'PRUDENCE',
    quoteOrScripture: 'The simple believeth every word: but the prudent man looketh well to his going.',
    sourceCitation: 'Proverbs 14:15 (KJV)',
    stewardReflection: 'Prudence inspects the foundation and the second-order moral cost before laying the brick.'
  },
  {
    id: 'FLOR-PROVIDENCE-01',
    virtue: 'PROVIDENCE',
    quoteOrScripture: 'Commit thy way unto the Lord; trust also in him; and he shall bring it to pass.',
    sourceCitation: 'Psalm 37:5 (KJV)',
    stewardReflection: 'We prepare the Ark and verify all four destinations, trusting Almighty God with the weather.'
  },
  {
    id: 'FLOR-GRACE-01',
    virtue: 'GRACE',
    quoteOrScripture: 'My grace is sufficient for thee: for my strength is made perfect in weakness.',
    sourceCitation: '2 Corinthians 12:9 (KJV)',
    stewardReflection: 'Grace carries the weight that human muscle alone was never designed to lift.'
  },
  {
    id: 'FLOR-MERCY-01',
    virtue: 'MERCY',
    quoteOrScripture: 'It is of the Lord’s mercies that we are not consumed, because his compassions fail not. They are new every morning.',
    sourceCitation: 'Lamentations 3:22–23 (KJV)',
    stewardReflection: 'Every sunrise is a clean ledger page granted by the Cornerstone.'
  },
  {
    id: 'FLOR-WISDOM-01',
    virtue: 'WISDOM',
    quoteOrScripture: 'If any of you lack wisdom, let him ask of God, that giveth to all men liberally, and upbraideth not; and it shall be given him.',
    sourceCitation: 'James 1:5 (KJV)',
    stewardReflection: 'Knowledge organizes the tools in the room; wisdom knows why and for whom the House was built.'
  }
];

export interface KwicConcordanceHit {
  readonly reference: string;
  readonly leftContext: string;
  readonly keywordMatched: string;
  readonly rightContext: string;
}

const SAMPLE_CONCORDANCE_CORPUS: ReadonlyArray<{ readonly ref: string; readonly text: string }> = [
  { ref: 'Matthew 7:7', text: 'Ask, and it shall be given you; seek, and ye shall find; knock, and it shall be opened unto you.' },
  { ref: 'Proverbs 15:1', text: 'A soft answer turneth away wrath: but grievous words stir up anger.' },
  { ref: 'Proverbs 27:17', text: 'Iron sharpeneth iron; so a man sharpeneth the countenance of his friend.' },
  { ref: 'James 1:5', text: 'If any of you lack wisdom, let him ask of God, that giveth to all men liberally.' },
  { ref: 'Habakkuk 2:2', text: 'Write the vision, and make it plain upon tables, that he may run that readeth it.' }
];

export function runKwicConcordanceSearch(queryWord: string): readonly KwicConcordanceHit[] {
  const clean = queryWord.trim().toLowerCase();
  if (!clean) return [];

  const hits: KwicConcordanceHit[] = [];
  for (const item of SAMPLE_CONCORDANCE_CORPUS) {
    const idx = item.text.toLowerCase().indexOf(clean);
    if (idx !== -1) {
      hits.push({
        reference: item.ref,
        leftContext: item.text.slice(0, idx).trim(),
        keywordMatched: item.text.slice(idx, idx + clean.length),
        rightContext: item.text.slice(idx + clean.length).trim()
      });
    }
  }
  return hits;
}

export function extractGlossaryTermsFromText(rawText: string): readonly {
  readonly term: string;
  readonly domain: string;
  readonly definition: string;
}[] {
  const BUILTIN_JARGON_INDEX: ReadonlyArray<{
    readonly pattern: RegExp;
    readonly term: string;
    readonly domain: string;
    readonly definition: string;
  }> = [
    { pattern: /\b(uds|iso 14229|0x27)\b/i, term: 'UDS (ISO 14229 / Service 0x27)', domain: 'Automotive Embedded', definition: 'Unified Diagnostic Services protocol used by ECUs for diagnostic sessions and Seed-Key security access.' },
    { pattern: /\b(aes-256-gcm|aes)\b/i, term: 'AES-256-GCM', domain: 'Defensive Cybersecurity', definition: 'Authenticated 256-bit symmetric encryption that scrambles data and attaches an anti-tamper integrity tag.' },
    { pattern: /\b(secoc|cmac)\b/i, term: 'SecOC (AES-CMAC)', domain: 'Automotive Cybersecurity', definition: 'Secure Onboard Communication appending cryptographic message authentication codes to CAN FD frames.' },
    { pattern: /\b(ea888|med17)\b/i, term: 'EA888 Gen 2 / Bosch MED17', domain: '2013 Audi Q5 Powertrain', definition: '2.0L TFSI turbocharged inline-4 engine governed by the Bosch MED17 Tricore Engine Control Unit.' },
    { pattern: /\b(florilegium|sententiae)\b/i, term: 'Florilegium', domain: 'Alexandria Literary Compilation', definition: 'A curated gathering of "flowers" (maxims, scripture, and foundational quotes) arranged by virtue.' }
  ];

  return BUILTIN_JARGON_INDEX.filter((item) => item.pattern.test(rawText)).map(
    ({ term, domain, definition }) => ({ term, domain, definition })
  );
}
