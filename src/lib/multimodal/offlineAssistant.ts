import {
  ConcordanceHit,
  LibrarySearchHit,
  STOP_WORDS,
  extractMeaningfulTerms,
  searchConcordanceKWIC,
  searchOfflineLibrary,
} from './offlineLibrary';

export type OfflineAssistantMode = 'understand' | 'mirror' | 'concordance';

export interface OfflineAssistantResponse {
  mode: OfflineAssistantMode;
  headline: string;
  spokenSummary: string;
  reflectionPoints?: {
    whatCameAcross: string;
    verifiedTerms: string[];
    conceptsToExploreNext: string[];
    wordingSuggestions: string[];
  };
  sourceHits: LibrarySearchHit[];
  concordanceHits: ConcordanceHit[];
  latencyMs: number;
}

const QUESTION_FRAME_RE =
  /^(?:hey|hi|please|can you|could you|tell me|what(?:'s| is| are)|who(?:'s| is| are)|where(?:'s| is| are)|when(?:'s| is| are)|why(?:'s| is| are)|how(?:'s| is| are| much| many| long| big| tall))\b[\s,:-]*/i;

const TERM_SYNONYMS: Record<string, string[]> = {
  biggest: ['largest', 'greatest', 'vast', 'pacific'],
  largest: ['biggest', 'greatest', 'vast'],
  smallest: ['tiniest', 'least', 'arctic'],
  ocean: ['oceans', 'pacific', 'atlantic', 'oceanography', 'marine', 'sea'],
  oceans: ['ocean', 'pacific', 'atlantic', 'oceanography', 'marine'],
  river: ['rivers', 'streams', 'nile', 'amazon'],
  lake: ['lakes', 'wetlands'],
  desert: ['deserts', 'steppes', 'sahara'],
  forest: ['forests', 'grasslands'],
};

function expandSearchQuery(raw: string): { cleanQuery: string; terms: string[] } {
  const stripped = raw
    .trim()
    .replace(QUESTION_FRAME_RE, '')
    .replace(/\b(?:in the world|on earth|of all time|right now)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const base = stripped || raw.trim();
  const baseTerms = extractMeaningfulTerms(base);
  const expanded = new Set<string>(baseTerms);
  for (const t of baseTerms) {
    for (const syn of TERM_SYNONYMS[t] ?? []) {
      expanded.add(syn);
    }
  }
  const expandedTerms = Array.from(expanded);
  const cleanQuery = Array.from(new Set([...base.split(/\s+/), ...expandedTerms]))
    .filter(Boolean)
    .join(' ');
  return { cleanQuery, terms: expandedTerms.length ? expandedTerms : baseTerms };
}

function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20);
}

function pickBestSentences(
  text: string,
  terms: string[],
  maxSentences = 2
): string {
  const sentences = splitSentences(text);
  if (sentences.length <= maxSentences) return text.slice(0, 420);
  const ranked = sentences
    .map((s, idx) => {
      const lower = s.toLowerCase();
      let score = idx === 0 ? 1.5 : 0;
      for (const t of terms) {
        if (lower.includes(t)) score += 3;
      }
      return { s, idx, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSentences)
    .sort((a, b) => a.idx - b.idx);
  return ranked.map((r) => r.s).join(' ');
}

function extractSalientReferenceTerms(
  hits: LibrarySearchHit[],
  userTerms: Set<string>
): string[] {
  const freq = new Map<string, number>();
  for (const hit of hits) {
    const words = hit.chunk.text
      .toLowerCase()
      .replace(/[^a-z'\-\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 5 && !STOP_WORDS.has(w) && !userTerms.has(w));
    for (const w of words) {
      freq.set(w, (freq.get(w) ?? 0) + 1);
    }
  }
  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([w]) => w);
}

export async function runOfflineAssistant(
  input: string,
  mode: OfflineAssistantMode,
  attachedVisualLabel?: string | null
): Promise<OfflineAssistantResponse> {
  const t0 = performance.now();
  const cleanInput = input.trim();
  const { cleanQuery, terms } = expandSearchQuery(cleanInput);

  if (mode === 'concordance') {
    const keyword =
      terms.length === 1 ? terms[0] : cleanQuery.split(/\s+/).slice(0, 3).join(' ');
    const concordanceHits = await searchConcordanceKWIC(keyword, 20);
    const latencyMs = Math.round(performance.now() - t0);

    if (concordanceHits.length === 0) {
      return {
        mode,
        headline: `No concordance matches for "${keyword}"`,
        spokenSummary: `No matching passage found for "${keyword}" in your local library. You can Save as Study Note, Create Flashcard, or Import Reference Book in the 20-Pillar Vault.`,
        sourceHits: [],
        concordanceHits: [],
        latencyMs,
      };
    }

    const uniqueBooks = Array.from(
      new Set(concordanceHits.map((c) => c.bookTitle))
    );
    return {
      mode,
      headline: `Concordance: ${concordanceHits.length} occurrences of "${keyword}" across ${uniqueBooks.length} source${uniqueBooks.length === 1 ? '' : 's'}`,
      spokenSummary: `[${concordanceHits[0].bookTitle}, ${concordanceHits[0].pageOrSection}] ${concordanceHits[0].leftContext}${concordanceHits[0].keyword}${concordanceHits[0].rightContext} (${concordanceHits.length} total occurrences across ${uniqueBooks.join(', ')}).`,
      sourceHits: [],
      concordanceHits,
      latencyMs,
    };
  }

  const hits = await searchOfflineLibrary(cleanQuery, 6, {
    includeBuiltInGuide: true,
  });
  const latencyMs = Math.round(performance.now() - t0);

  if (hits.length === 0) {
    return {
      mode,
      headline: 'No matching passage found in local library',
      spokenSummary:
        'No matching passage was found in the local library for those terms. Suggested PDA actions: Save as Study Note, Create Flashcard, or Import Reference Book.',
      sourceHits: [],
      concordanceHits: [],
      latencyMs,
    };
  }

  if (mode === 'mirror') {
    const userTermSet = new Set(terms);
    const verifiedTerms = Array.from(
      new Set(hits.flatMap((h) => h.matchedTerms))
    ).slice(0, 8);
    const conceptsToExploreNext = extractSalientReferenceTerms(
      hits.slice(0, 3),
      userTermSet
    );

    const thesaurusHits = hits.filter(
      (h) => h.chunk.pillarId === 'thesaurus' || h.chunk.pillarId === 'dictionary'
    );
    const wordingSuggestions = thesaurusHits
      .slice(0, 2)
      .map(
        (h) =>
          `${h.chunk.bookTitle} (${h.chunk.heading}): ${pickBestSentences(h.chunk.text, terms, 1)}`
      );

    const coreSentence = splitSentences(cleanInput)[0] ?? cleanInput;
    const topRef = hits[0];
    const topExcerpt = pickBestSentences(topRef.chunk.text, terms, 2);

    const whatCameAcross =
      verifiedTerms.length > 0
        ? `The core point coming across is centered on ${verifiedTerms
            .slice(0, 4)
            .join(', ')}—specifically: "${coreSentence.slice(0, 180)}${coreSentence.length > 180 ? '…' : ''}"`
        : `You are explaining: "${coreSentence.slice(0, 180)}"`;

    const spokenSummary = `${whatCameAcross} Comparing that against ${topRef.chunk.bookTitle} (${topRef.chunk.heading}): ${topExcerpt}${
      conceptsToExploreNext.length > 0
        ? ` To make your explanation even clearer, consider whether you also want to touch on: ${conceptsToExploreNext.slice(0, 3).join(', ')}.`
        : ''
    }`;

    return {
      mode,
      headline: `Explanation Mirror · Cross-checked against ${hits.length} local passage${hits.length === 1 ? '' : 's'}`,
      spokenSummary,
      reflectionPoints: {
        whatCameAcross,
        verifiedTerms,
        conceptsToExploreNext,
        wordingSuggestions,
      },
      sourceHits: hits,
      concordanceHits: [],
      latencyMs,
    };
  }

  // Default: 'understand' mode — Direct passage-first lookup from local storage
  const byPillar = new Map<string, LibrarySearchHit>();
  for (const h of hits) {
    if (!byPillar.has(h.chunk.pillarId)) {
      byPillar.set(h.chunk.pillarId, h);
    }
  }
  const diverseTop = Array.from(byPillar.values()).slice(0, 3);
  const summaryParts = diverseTop.map((h) => {
    const excerpt = pickBestSentences(h.chunk.text, terms, 2);
    return `[${h.chunk.bookTitle} — ${h.chunk.heading}, ${h.chunk.pageOrSection}]: ${excerpt}`;
  });

  const visualPrefix = attachedVisualLabel
    ? `[Attached: ${attachedVisualLabel}] `
    : '';

  return {
    mode,
    headline: `Top Match: ${diverseTop[0].chunk.bookTitle} (${diverseTop[0].chunk.pageOrSection})`,
    spokenSummary: `${visualPrefix}${summaryParts.join(' ')}`,
    sourceHits: hits,
    concordanceHits: [],
    latencyMs,
  };
}
