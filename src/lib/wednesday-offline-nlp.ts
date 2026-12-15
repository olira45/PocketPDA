import { createFlashcard, type Flashcard } from './academic-db';
import { getEducationStageMeta, type EducationStage } from './pda-db';

const STOP_WORDS = new Set([
  'about', 'above', 'after', 'again', 'against', 'all', 'also', 'although', 'among', 'and',
  'another', 'any', 'are', 'around', 'because', 'been', 'before', 'being', 'below', 'between',
  'both', 'but', 'by', 'can', 'could', 'did', 'does', 'doing', 'done', 'down', 'during', 'each',
  'either', 'enough', 'even', 'every', 'few', 'first', 'for', 'from', 'further', 'had', 'has',
  'have', 'having', 'here', 'hers', 'herself', 'him', 'himself', 'his', 'how', 'however', 'into',
  'its', 'itself', 'just', 'large', 'less', 'like', 'likely', 'made', 'make', 'many', 'may',
  'might', 'more', 'most', 'much', 'must', 'near', 'neither', 'never', 'new', 'next', 'none',
  'not', 'now', 'often', 'once', 'only', 'other', 'others', 'our', 'ours', 'out', 'over', 'own',
  'page', 'part', 'perhaps', 'quite', 'rather', 'really', 'same', 'several', 'shall', 'she',
  'should', 'since', 'small', 'some', 'someone', 'something', 'sometimes', 'still', 'such',
  'take', 'than', 'that', 'the', 'their', 'theirs', 'them', 'themselves', 'then', 'there',
  'therefore', 'these', 'they', 'thing', 'things', 'think', 'those', 'though', 'through',
  'thus', 'time', 'today', 'together', 'too', 'toward', 'under', 'until', 'upon', 'use', 'used',
  'using', 'very', 'was', 'way', 'well', 'were', 'what', 'when', 'where', 'whether', 'which',
  'while', 'who', 'whom', 'whose', 'why', 'will', 'with', 'within', 'without', 'work', 'would',
  'your', 'yours',
]);

const DISCOURSE_BOOSTERS = [
  'therefore',
  'in contrast',
  'defined as',
  'means that',
  'refers to',
  'consequently',
  'crucially',
  'in essence',
  'by contrast',
  'first,',
  'second,',
  'finally,',
  'because',
  'the core',
  'central',
  'fundamental',
];

export interface RankedSentence {
  index: number;
  text: string;
  score: number;
  keywords: string[];
}

export interface OfflineFlashcardCandidate {
  id: string;
  front: string;
  back: string;
  deck: string;
  sourceBookId?: string;
  sourcePage?: number;
  citation?: string;
  selected: boolean;
}

/**
 * Scrubs repeated PDF running headers/footers, isolated page numbers,
 * and citation-heavy footnote lines before running TF-IDF scoring.
 */
export function scrubPdfBoilerplate(raw: string): string {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const freq = new Map<string, number>();
  for (const l of lines) {
    const trimmed = l.trim();
    if (trimmed.length > 0 && trimmed.length <= 72) {
      freq.set(trimmed.toLowerCase(), (freq.get(trimmed.toLowerCase()) ?? 0) + 1);
    }
  }

  const kept: string[] = [];
  for (const l of lines) {
    const trimmed = l.trim();
    if (!trimmed) {
      kept.push('');
      continue;
    }
    // Isolated page markers like "14", "- 14 -", "Page 14 of 200"
    if (/^(?:[-–—]?\s*(?:page\s*)?\d{1,4}(?:\s*(?:of|\/)\s*\d{1,4})?\s*[-–—]?)$/i.test(trimmed)) {
      continue;
    }
    // Repeating running header/footer line appearing 2+ times
    if (trimmed.length <= 72 && (freq.get(trimmed.toLowerCase()) ?? 0) >= 2 && !/[.!?]$/.test(trimmed)) {
      continue;
    }
    // Footnote-heavy citation lines like "[12] See also Smith, pp. 42-48; Ibid."
    if (/^(?:\[\d{1,3}\]|\d{1,3}\.\s*(?:See|Ibid\.|Op\.\s*cit\.|Cf\.))/i.test(trimmed)) {
      continue;
    }
    kept.push(l);
  }
  return kept.join('\n');
}

/**
 * Deterministic suffix stemmer / root-word lemmatizer so inflected college terms
 * (running, studied, compassions, philosophically, sanctification) resolve cleanly.
 */
export function lemmatizeWord(rawWord: string): string[] {
  const w = rawWord.trim().toLowerCase().replace(/[^\p{L}'-]/gu, '');
  if (!w || w.length < 3) return w ? [w] : [];

  const candidates = new Set<string>([w]);
  const add = (stem: string) => {
    if (stem.length >= 3) candidates.add(stem);
  };

  if (w.endsWith('ies') && w.length > 4) add(`${w.slice(0, -3)}y`);
  if (w.endsWith('ied') && w.length > 4) add(`${w.slice(0, -3)}y`);
  if (w.endsWith('ves') && w.length > 4) {
    add(`${w.slice(0, -3)}f`);
    add(`${w.slice(0, -3)}fe`);
  }
  if (w.endsWith('es') && w.length > 4) {
    add(w.slice(0, -2));
    add(w.slice(0, -1));
  } else if (w.endsWith('s') && !w.endsWith('ss') && w.length > 3) {
    add(w.slice(0, -1));
  }

  if (w.endsWith('ing') && w.length > 5) {
    const base = w.slice(0, -3);
    add(base);
    add(`${base}e`);
    if (base.length >= 2 && base[base.length - 1] === base[base.length - 2]) {
      add(base.slice(0, -1));
    }
  }
  if (w.endsWith('ed') && w.length > 4) {
    const base = w.slice(0, -2);
    add(base);
    add(`${base}e`);
    if (base.length >= 2 && base[base.length - 1] === base[base.length - 2]) {
      add(base.slice(0, -1));
    }
  }

  if (w.endsWith('ically') && w.length > 8) add(w.slice(0, -4));
  if (w.endsWith('ly') && w.length > 4) {
    const base = w.slice(0, -2);
    add(base);
    if (base.endsWith('i')) add(`${base.slice(0, -1)}y`);
  }
  if (w.endsWith('ment') && w.length > 6) add(w.slice(0, -4));
  if (w.endsWith('ness') && w.length > 6) {
    const base = w.slice(0, -4);
    add(base);
    if (base.endsWith('i')) add(`${base.slice(0, -1)}y`);
  }
  if (w.endsWith('ation') && w.length > 7) {
    add(`${w.slice(0, -5)}e`);
    add(w.slice(0, -5));
  } else if (w.endsWith('tion') && w.length > 6) {
    add(`${w.slice(0, -4)}te`);
    add(w.slice(0, -3));
  }
  if (w.endsWith('ity') && w.length > 5) {
    add(w.slice(0, -3));
    add(`${w.slice(0, -3)}e`);
  }

  return Array.from(candidates);
}

export function cleanNlpWhitespace(raw: string): string {
  return scrubPdfBoilerplate(raw)
    .replace(/\r\n/g, '\n')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

export function splitIntoSentences(raw: string): string[] {
  const cleaned = cleanNlpWhitespace(raw)
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, ' ');
  return cleaned
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“(\[])/)
    .map(s => s.trim())
    .filter(s => s.length >= 24 && s.split(/\s+/).length >= 5);
}

export function tokenizeNlpWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9áéíóúüñàâçéèêëîïôûùüÿ'\s-]/gi, ' ')
    .split(/\s+/)
    .map(w => w.replace(/^['-]+|['-]+$/g, ''))
    .filter(w => w.length >= 3 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));
}

export function extractKeyTermsNlp(text: string, limit = 8): string[] {
  const freq = new Map<string, number>();
  const lines = cleanNlpWhitespace(text).split('\n');
  lines.forEach((line, lineIdx) => {
    const isHeading = lineIdx === 0 || (line.length < 70 && !/[.!?]$/.test(line.trim()));
    const weight = isHeading ? 2 : 1;
    for (const w of tokenizeNlpWords(line)) {
      freq.set(w, (freq.get(w) ?? 0) + weight);
    }
  });
  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, limit)
    .map(([w]) => w);
}

export function extractVocabularyCandidates(text: string, limit = 10): string[] {
  const freq = new Map<string, number>();
  const matches = cleanNlpWhitespace(text).match(/[A-Za-z][A-Za-z'-]{5,}/g) ?? [];
  for (const m of matches) {
    const low = m.toLowerCase();
    if (STOP_WORDS.has(low)) continue;
    freq.set(low, (freq.get(low) ?? 0) + 1);
  }
  return Array.from(freq.entries())
    .sort((a, b) => {
      const scoreA = Math.min(a[0].length, 14) + (a[1] === 1 ? 2 : 1);
      const scoreB = Math.min(b[0].length, 14) + (b[1] === 1 ? 2 : 1);
      return scoreB - scoreA;
    })
    .slice(0, limit)
    .map(([w]) => w);
}

export function extractRankedSentences(raw: string, maxSentences = 4): RankedSentence[] {
  const sentences = splitIntoSentences(raw);
  if (sentences.length === 0) return [];

  const docFreq = new Map<string, number>();
  const sentTokens = sentences.map(s => tokenizeNlpWords(s));
  for (const tokens of sentTokens) {
    const seen = new Set(tokens);
    for (const t of seen) {
      docFreq.set(t, (docFreq.get(t) ?? 0) + 1);
    }
  }

  const totalDocs = sentences.length;
  const termWeight = (term: string, countInSent: number): number => {
    const df = docFreq.get(term) ?? 1;
    const idf = Math.log(1 + totalDocs / (df + 0.5));
    return (1 + Math.log(1 + countInSent)) * idf;
  };

  const scored: RankedSentence[] = sentences.map((text, index) => {
    const tokens = sentTokens[index];
    const counts = new Map<string, number>();
    for (const t of tokens) counts.set(t, (counts.get(t) ?? 0) + 1);

    let score = 0;
    for (const [term, c] of counts) {
      score += termWeight(term, c);
    }
    score = score / Math.max(4, Math.sqrt(tokens.length + 2));

    if (index === 0) score *= 1.35;
    else if (index === 1) score *= 1.15;
    else if (index === sentences.length - 1) score *= 1.1;

    const low = text.toLowerCase();
    for (const marker of DISCOURSE_BOOSTERS) {
      if (low.includes(marker)) {
        score *= 1.2;
        break;
      }
    }

    const keywords = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([k]) => k);

    return { index, text, score, keywords };
  });

  const chosen: RankedSentence[] = [];
  const pool = [...scored].sort((a, b) => b.score - a.score);
  for (const cand of pool) {
    if (chosen.length >= maxSentences) break;
    const candSet = new Set(sentTokens[cand.index]);
    const tooSimilar = chosen.some(prev => {
      const prevSet = new Set(sentTokens[prev.index]);
      let overlap = 0;
      for (const w of candSet) if (prevSet.has(w)) overlap += 1;
      return overlap / Math.max(1, Math.min(candSet.size, prevSet.size)) > 0.65;
    });
    if (!tooSimilar) chosen.push(cand);
  }

  return chosen.sort((a, b) => a.index - b.index);
}

export function summarizeOfflineText(
  text: string,
  label?: string,
  citation?: string,
  maxPoints = 4
): string {
  const ranked = extractRankedSentences(text, maxPoints);
  const keyTerms = extractKeyTermsNlp(text, 5);
  const heading = `**Summary${label ? `: ${label}` : ''}**${citation ? ` ${citation}` : ''}`;
  if (ranked.length === 0) {
    const clean = cleanNlpWhitespace(text).slice(0, 320);
    return `${heading}\n\n${clean || 'No readable text found in the active passage.'}`;
  }

  const lines = [heading, ''];
  for (const r of ranked) {
    lines.push(`• ${r.text}`);
  }
  if (keyTerms.length > 0) {
    lines.push('');
    lines.push(`**Core Anchors:** ${keyTerms.join(', ')}`);
  }
  return lines.join('\n');
}

export function buildOfflineFlashcardCandidates(
  rawText: string,
  deckTitle: string,
  bookId?: string,
  page?: number,
  citation?: string,
  maxCards = 5
): OfflineFlashcardCandidate[] {
  const deck = deckTitle || 'Study Deck';
  const sentences = splitIntoSentences(rawText);
  const ranked = extractRankedSentences(rawText, Math.max(maxCards * 2, 8));
  const keyTerms = extractKeyTermsNlp(rawText, 8);

  const candidates: OfflineFlashcardCandidate[] = [];
  const usedFronts = new Set<string>();

  const pushCard = (front: string, back: string) => {
    const fKey = front.toLowerCase();
    if (usedFronts.has(fKey) || front.length < 8 || back.length < 12) return;
    usedFronts.add(fKey);
    candidates.push({
      id: `cand-${candidates.length + 1}-${Math.random().toString(36).slice(2, 6)}`,
      front: front.trim(),
      back: back.trim(),
      deck,
      sourceBookId: bookId,
      sourcePage: page,
      citation,
      selected: true,
    });
  };

  for (const s of sentences) {
    if (candidates.length >= maxCards) break;
    const defMatch = s.match(
      /^([A-Z][^,.;:()]{2,56}?)\s+(?:is defined as|refers to|means|represents|signifies|is the study of)\s+(.+)$/i
    );
    if (defMatch) {
      pushCard(`What does "${defMatch[1].trim()}" refer to?`, s);
      continue;
    }
    const colonMatch = s.match(/^([A-Z][A-Za-z0-9\s'-]{2,42}):\s+(.{18,})$/);
    if (colonMatch) {
      pushCard(`Explain: ${colonMatch[1].trim()}`, colonMatch[2].trim());
    }
  }

  for (let i = 0; i < ranked.length && candidates.length < maxCards; i++) {
    const r = ranked[i];
    const anchor = r.keywords[0] || keyTerms[i % Math.max(1, keyTerms.length)] || 'this passage';
    const prettyAnchor = anchor.charAt(0).toUpperCase() + anchor.slice(1);
    pushCard(
      `How does "${prettyAnchor}" function in ${deck}${page ? ` (p. ${page})` : ''}?`,
      r.text
    );
  }

  if (candidates.length === 0) {
    const snippet = cleanNlpWhitespace(rawText).slice(0, 260);
    if (snippet) {
      pushCard(`Core takeaway from ${deck}${page ? ` (p. ${page})` : ''}`, snippet);
    }
  }

  return candidates.slice(0, maxCards);
}

export function materializeSelectedFlashcards(selected: OfflineFlashcardCandidate[]): Flashcard[] {
  return selected
    .filter(c => c.selected)
    .map(c =>
      createFlashcard({
        deck: c.deck,
        front: c.front,
        back: `${c.back}${c.citation ? ` ${c.citation}` : ''}`,
        sourceBookId: c.sourceBookId,
        page: c.sourcePage,
      })
    );
}

export function buildOfflineQuizQuestions(
  rawText: string,
  sourceLabel?: string,
  count = 4
): string {
  const candidates = buildOfflineFlashcardCandidates(rawText, sourceLabel || 'Your Desk', undefined, undefined, undefined, count);
  if (candidates.length === 0) {
    return 'Save a few lines in Notes or open a book page so I can generate self-test questions from your own materials.';
  }
  const lines = [
    `**Self-Test Quiz${sourceLabel ? ` — ${sourceLabel}` : ''}** (On-Device)`,
    '',
  ];
  candidates.forEach((c, idx) => {
    lines.push(`${idx + 1}. ${c.front}`);
    lines.push(`   Answer Check: ${c.back}`);
  });
  return lines.join('\n');
}

export interface TeachItBackEvaluation {
  affirmedPoints: string[];
  blindSpots: Array<{ kind: 'Jargon Swap' | 'Silent Logical Leap' | 'Borrowed Example'; detail: string }>;
  replyText: string;
}

/**
 * Lasallian older-brother "Teach It Back" feedback:
 * Affirms what landed clearly first, then highlights at most 1–2 specific blind spots.
 */
export function evaluateTeachItBackOffline(
  explanation: string,
  sourceLabel: string,
  sourceText: string,
  educationStage: EducationStage = 'undergraduate'
): TeachItBackEvaluation {
  const stageMeta = getEducationStageMeta(educationStage);
  const expClean = cleanNlpWhitespace(explanation);
  const expLow = expClean.toLowerCase();
  const keyTerms = extractKeyTermsNlp(sourceText || explanation, 6);
  const stems = new Set(tokenizeNlpWords(expClean).flatMap(w => lemmatizeWord(w)));

  const matched = keyTerms.filter(t => lemmatizeWord(t).some(s => stems.has(s)) || expLow.includes(t));
  const missing = keyTerms.filter(t => !matched.includes(t));

  const affirmedPoints: string[] = [];
  if (matched.length > 0) {
    affirmedPoints.push(`You anchored your explanation around ${matched.slice(0, 3).map(w => `"${w}"`).join(', ')}.`);
  } else {
    affirmedPoints.push('You stepped back from the page and started building the idea in your own voice.');
  }
  const minBreathWords =
    educationStage === 'kids' || educationStage === 'elem_lower' || educationStage === 'elementary'
      ? 8
      : educationStage === 'middle_school'
        ? 10
        : 12;
  if (expClean.split(/\s+/).length >= minBreathWords) {
    affirmedPoints.push('Your explanation has enough breathing room to connect the cause and outcome cleanly.');
  }

  const blindSpots: TeachItBackEvaluation['blindSpots'] = [];

  // 1. Jargon Swap check: scales threshold with global 5-stage Learner Lens
  const jargonLen = stageMeta.jargonMaxLetters;
  const heavyUsed = matched.filter(w => w.length >= jargonLen);
  const hasPlainBridge = /\b(means|basically|in plain words|like|picture|for example|works by|so that)\b/i.test(expClean);
  if (heavyUsed.length > 0 && !hasPlainBridge) {
    blindSpots.push({
      kind: 'Jargon Swap',
      detail: `At ${stageMeta.shortLabel} level, translate "${heavyUsed[0]}" once into everyday kitchen-table words instead of leaving the textbook word alone.`,
    });
  } else if (missing.length > 0) {
    blindSpots.push({
      kind: 'Jargon Swap',
      detail: `Try weaving "${missing[0]}" into your explanation in simple everyday speech so nothing key stays offstage.`,
    });
  }

  // 2. Silent Logical Leap check: missing causal bridge ('because', 'since', 'therefore', 'so')
  const hasCausalLink = /\b(because|since|therefore|thus|so that|which leads|turns into|causes)\b/i.test(expClean);
  if (!hasCausalLink && blindSpots.length < 2) {
    blindSpots.push({
      kind: 'Silent Logical Leap',
      detail:
        educationStage === 'undergraduate'
          ? 'Trace the explicit hinge premise ("because..." or "since...") so the inference step is fully defensible.'
          : 'Add one clear "because..." or "which leads to..." link showing why the first step produces the outcome.',
    });
  }

  // 3. Borrowed Example / everyday picture check
  const hasExample = /\b(example|like a|imagine|say a|picture|for instance|just like)\b/i.test(expClean);
  if (!hasExample && blindSpots.length < 2) {
    blindSpots.push({
      kind: 'Borrowed Example',
      detail:
        educationStage === 'kids' || educationStage === 'elem_lower' || educationStage === 'elementary' || educationStage === 'middle_school'
          ? 'Give one quick picture from home, shop, or daily life in your own words.'
          : 'Pair the idea with one ordinary everyday example of your own rather than relying on the textbook phrasing.',
    });
  }

  const lines = [
    `**Teach It Back Review (${stageMeta.shortLabel})${sourceLabel ? ` — ${sourceLabel}` : ''}**`,
    '',
    `**What Landed Clearly:** ${affirmedPoints.join(' ')}`,
  ];

  const capped = blindSpots.slice(0, 2);
  if (capped.length > 0) {
    lines.push('', '**One or Two Spots to Sharpen:**');
    capped.forEach(b => lines.push(`• **${b.kind}:** ${b.detail}`));
  }

  lines.push(
    '',
    '**Next Step:** Try saying the whole idea once more in two plain sentences plus one everyday example from daily life.'
  );

  return {
    affirmedPoints,
    blindSpots: capped,
    replyText: lines.join('\n'),
  };
}


// Mark VI v6.1.6 Grand Synthesis Offline Knowledge Router (20 Alexandria Pillars, E-Ink TTS, Automotive CAN)
export function buildV615GrandSynthesisKnowledgeReply(rawPrompt: string): string | null {
  const q = (rawPrompt || '').trim().toLowerCase();
  if (!q) return null;

  if (/\b(florilegium|chrestomathy|festschrift|gazetteer|concordance|collocation|etymolog|miscellany|compendium|omnibus|alexandria)\b/.test(q)) {
    return [
      'Here is how the 20-Pillar Alexandria Engine organizes human knowledge offline in v6.1.6:',
      '• Lexical & Linguistic (1–8): Dictionary (IPA & sense order), Thesaurus (Roget 6-Class tree), Encyclopedia, Glossary, Lexicon (Hebrew/Greek roots), Collocation Matrix, Etymological Dictionary (*PIE roots), and Style Guide Comparator (Chicago/AP/APA/MLA).',
      '• Spatial & Temporal (9–12): Astronomical/Sabbath Almanac, Multi-Layer Atlas, KWIC Concordance, and Gazetteer (coordinates & ancient/modern place names).',
      '• Literary & Scholarly Compilations (13–20): Anthology, Compendium, Omnibus, Chrestomathy, Florilegium (indexed by Fortitude, Justice, Temperance, Prudence, Providence, Grace, Mercy, and Wisdom), Seminar Reader, Miscellany, and Festschrift.'
    ].join('\n');
  }

  if (/\b(e-ink|e ink|kaleido|whispersync|voiceview|onyx boox)\b/.test(q)) {
    return [
      'Universal E-Ink & Immersion Audio Studio (v6.1.6):',
      '• Zero-Ghosting E-Ink Paper Mode locks pure #FFFFFF matte paper with #000000 ink, 2px borders, zero CSS animations, and 3-zone page tap navigation for Onyx Boox, PocketBook, and bright sunlight.',
      '• Pre-Speech NLP Normalizer expands citations (Matt 7:7), hex codes (0x27), and Roman numerals before local baritone narration, while Cross-Wing Whispersync saves your exact sentence offset between Reader and Audi Q5 Car Desk.'
    ].join('\n');
  }

  if (/\b(uds|0x27|seed-key|seed key|med17|winols|td1|savvycan|socketcan|secoc|cmac|sfd|can injection|relay attack|can bus)\b/.test(q)) {
    return [
      'Automotive Embedded Systems & Defensive Cybersecurity Breakdown (v6.1.6):',
      '1. Soft-Modding / UDS (ISO 14229): Modifies NVRAM/EEPROM Long-Coding bitmasks via Service 0x27 Seed-Key challenge-response handshakes (VCDS, OBDeleven, FORScan, BimmerCode).',
      '2. ECU / TCU Remapping: Reshapes 3D boost, timing, and fueling maps (e.g., Bosch MED17 / ZF 8HP) with block checksum recalculation; increments dealership flash counters (TD1).',
      '3. Hardware MitM & SocketCAN: Bridges LVDS video + CAN rotary frames (ID 0x461) without altering factory flash, or isolates differential hex bytes via Linux SocketCAN/SavvyCAN.',
      '4. 2026 Defense: UN ECE R155, VAG SFD diagnostic firewalls, CAN FD SecOC rolling 128-bit AES-CMAC signatures, and Ultra-Wideband (UWB) nanosecond time-of-flight key fobs defeat relay and headlight CAN-injection attacks.'
    ].join('\n');
  }

  return null;
}
