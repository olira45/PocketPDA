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
  const terms = extractMeaningfulTerms(cleanInput);

  if (mode === 'concordance') {
    const keyword =
      terms.length === 1 ? terms[0] : cleanInput.split(/\s+/).slice(0, 3).join(' ');
    const concordanceHits = await searchConcordanceKWIC(keyword, 20);
    const latencyMs = Math.round(performance.now() - t0);

    if (concordanceHits.length === 0) {
      return {
        mode,
        headline: `No concordance matches for "${keyword}"`,
        spokenSummary: `I searched every locally indexed page for "${keyword}" and found zero occurrences. Import your downloaded PDF or EPUB volumes in the 20-Pillar Vault below to expand your offline index.`,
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
      spokenSummary: `Found ${concordanceHits.length} occurrences of "${keyword}" across ${uniqueBooks.join(', ')}. First occurrence in ${concordanceHits[0].bookTitle}, ${concordanceHits[0].pageOrSection}: ${concordanceHits[0].leftContext}${concordanceHits[0].keyword}${concordanceHits[0].rightContext}`,
      sourceHits: [],
      concordanceHits,
      latencyMs,
    };
  }

  const hits = await searchOfflineLibrary(cleanInput, 6, {
    includeBuiltInGuide: true,
  });
  const latencyMs = Math.round(performance.now() - t0);

  if (hits.length === 0) {
    return {
      mode,
      headline: 'No matching entries found in your offline books yet',
      spokenSummary:
        'I searched your entire local device vault without internet, but did not find entries covering those exact terms yet. Drop your downloaded Britannica, Webster’s, or Roget’s PDF/EPUB files into the 20-Pillar Vault below so I can pull directly from them.',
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

  // Default: 'understand' mode — Multi-pillar first-principles synthesis purely from device storage
  const byPillar = new Map<string, LibrarySearchHit>();
  for (const h of hits) {
    if (!byPillar.has(h.chunk.pillarId)) {
      byPillar.set(h.chunk.pillarId, h);
    }
  }
  const diverseTop = Array.from(byPillar.values()).slice(0, 3);
  const summaryParts = diverseTop.map((h) => {
    const excerpt = pickBestSentences(h.chunk.text, terms, 2);
    return `From ${h.chunk.bookTitle} (${h.chunk.heading}): ${excerpt}`;
  });

  const visualPrefix = attachedVisualLabel
    ? `Looking at "${attachedVisualLabel}" alongside your question: `
    : '';

  return {
    mode,
    headline: `Local Synthesis from ${diverseTop.length} Reference Source${diverseTop.length === 1 ? '' : 's'}`,
    spokenSummary: `${visualPrefix}${summaryParts.join(' ')}`,
    sourceHits: hits,
    concordanceHits: [],
    latencyMs,
  };
}
