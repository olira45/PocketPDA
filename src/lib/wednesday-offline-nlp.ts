import { createFlashcard, type Flashcard } from './academic-db';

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
  'therefore', 'these', 'they', 'thing', 'things', 'this', 'those', 'though', 'through',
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

export function cleanNlpWhitespace(raw: string): string {
  return raw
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
    const isHeading = lineIdx === 0 || line.length < 70 && !/[.!?]$/.test(line.trim());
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
    // Prefer rich academic / literary terms (longer, rarer frequency)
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

  // Build corpus term frequencies across all sentences (TF * inverse-spread smoothness)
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
    // Length normalization so short punchy topic sentences aren't buried by run-on sentences
    score = score / Math.max(4, Math.sqrt(tokens.length + 2));

    // Topic-sentence / opening boost
    if (index === 0) score *= 1.35;
    else if (index === 1) score *= 1.15;
    else if (index === sentences.length - 1) score *= 1.1;

    // Discourse marker / definition boost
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

  // Greedy MMR-style diversity selection to avoid near-duplicate sentences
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

  // Pass 1: Definition & structural relationships ("X is defined as Y", "X means Y", "Term: Explanation")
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

  // Pass 2: Ranked central sentences paired with their core anchor term
  for (let i = 0; i < ranked.length && candidates.length < maxCards; i++) {
    const r = ranked[i];
    const anchor = r.keywords[0] || keyTerms[i % Math.max(1, keyTerms.length)] || 'this passage';
    const prettyAnchor = anchor.charAt(0).toUpperCase() + anchor.slice(1);
    pushCard(
      `How does "${prettyAnchor}" function in ${deck}${page ? ` (p. ${page})` : ''}?`,
      r.text
    );
  }

  // Pass 3: Concise key-concept recall fallback if passage was very short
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
