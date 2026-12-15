// src/lib/wednesday-veronica.ts — Mark III & Mark VI Colossal (v6.1.0)
// 5-Tier Exact Measure | 4 OS Faces | 7-Channel Veronica | Spin the Golden Orb | Pin It for Signal

import {
  LearnerTier,
  OSModality,
  WednesdayGear,
  ensureStewardStatement,
  isSundaySabbath,
  pinQuestionForSignal
} from './wednesday-identity';

export type BlueLabelDomain =
  | 'AUDI_Q5_EA888'
  | 'SCRIPTURE_PEACE'
  | 'LEWIS_STEM'
  | 'STEWARDSHIP'
  | 'PARLOR_STRATEGY'
  | 'WONDER_AND_THESIS';

export type WonderTheme =
  | 'CREATION_SCRIPTURE'
  | 'ENGINES_PHYSICS'
  | 'HISTORY_PEACE'
  | 'MUSIC_PARLOR'
  | 'BODY_STEWARDSHIP';

export interface TierPlate {
  readonly directAnswer: string;
  readonly lewisAnalogy?: string;
  readonly depthNoteOrSpec?: string;
  readonly stealthProbeStep: string;
  readonly spokenCarCap?: string;
}

export interface BlueLabelNode {
  readonly id: string;
  readonly domain: BlueLabelDomain;
  readonly wonderTheme?: WonderTheme;
  readonly linkedRoomId?: string;
  readonly title: string;
  readonly guestModeSafe: boolean;
  readonly intentTriggers: readonly string[];
  readonly keywordsLemmatized: readonly string[];
  readonly principleOrScripture: string;
  readonly tierPlates: Partial<Record<LearnerTier, TierPlate>> & {
    readonly UNDERGRAD_TRADE: TierPlate;
  };
}

export interface StewardSessionContext {
  readonly modality: OSModality;
  readonly gear: WednesdayGear;
  readonly activeTier: LearnerTier;
  readonly guestMode: boolean;
  readonly speedMph: number;
  readonly now?: Date;
}

const PHONETIC_TERM_ALIASES: ReadonlyArray<readonly [RegExp, string]> = [
  [/\b(cue five|q five|queue five|audi q5|tfsi|ea triple eight|ea888)\b/gi, 'AUDI_Q5_EA888'],
  [/\b(oil men|oil min|yellow oil|low oil light|502 00)\b/gi, 'AUDI_Q5_OIL_MIN'],
  [/\b(p c v|pcv whistle|crankcase valve|p0171|p0299|epc light)\b/gi, 'AUDI_Q5_FAULT'],
  [/\b(mel kids a deck|melchizedek)\b/gi, 'melchizedek'],
  [/\b(eska tology|eschatology)\b/gi, 'eschatology'],
  [/\b(tour a 613|torah 6 13)\b/gi, 'torah_613'],
  [/\b(de la salle|dela sal)\b/gi, 'de_la_salle']
];

const EXPLICIT_VERONICA_COMMAND =
  /\b(deploy\s+(veronica|for on a car|onica|ironica)|wednesday[, ]+open the whole house|full counsel on|summon veronica)\b/i;

const EXPLICIT_WONDER_CUE =
  /\b(tell (me|us) a fun fact|give (me|us|the room) a fun fact|spin the (golden )?orb|surprise (me|us)|share something worth knowing|did you know)\b/i;

export function detectRequestedTierOverride(transcript: string): LearnerTier | null {
  const commandPrefix =
    /(?:set a(?:nother)? plate for|explain (?:this )?(?:for|like|at)|scale (?:this )?to|switch (?:tier |desk )?to)\s+/i;
  const match = transcript.match(commandPrefix);
  if (!match || match.index === undefined) return null;

  const targetSlice = transcript.slice(
    match.index + match[0].length,
    match.index + match[0].length + 40
  );
  if (/\b(k[- ]?(?:through|to)?[- ]?5|kindergarten|elementary|little kid|kids?)\b/i.test(targetSlice)) {
    return 'K_5';
  }
  if (/\b(6[- ]?(?:through|to)?[- ]?8|middle school|sixth|seventh|eighth)\b/i.test(targetSlice)) {
    return 'G6_8';
  }
  if (/\b(9[- ]?(?:through|to)?[- ]?12|high school|ninth|tenth|eleventh|twelfth|teen)\b/i.test(targetSlice)) {
    return 'G9_12';
  }
  if (/\b(undergrad|trade|shop|craftsman|college)\b/i.test(targetSlice)) {
    return 'UNDERGRAD_TRADE';
  }
  if (/\b(post[- ]?grad|seminary|scholar|doctoral|graduate)\b/i.test(targetSlice)) {
    return 'POST_GRAD';
  }
  return null;
}

export function normalizeOfflineTranscript(rawTranscript: string): {
  normalizedText: string;
  explicitVeronicaTrigger: boolean;
  explicitWonderTrigger: boolean;
  tierOverride: LearnerTier | null;
} {
  let text = rawTranscript.trim();
  const explicitVeronicaTrigger = EXPLICIT_VERONICA_COMMAND.test(text);
  const explicitWonderTrigger = EXPLICIT_WONDER_CUE.test(text);
  const tierOverride = detectRequestedTierOverride(text);

  for (const [pattern, replacement] of PHONETIC_TERM_ALIASES) {
    text = text.replace(pattern, replacement);
  }

  return { normalizedText: text, explicitVeronicaTrigger, explicitWonderTrigger, tierOverride };
}

function cleanSentence(text: string): string {
  const trimmed = text.trim().replace(/[.?!\s]+$/, '');
  return trimmed ? `${trimmed}.` : '';
}

function resolvePlateForTier(node: BlueLabelNode, targetTier: LearnerTier): TierPlate {
  return node.tierPlates[targetTier] ?? node.tierPlates.UNDERGRAD_TRADE;
}

export function composeBlueLabelPlate(
  node: BlueLabelNode,
  ctx: StewardSessionContext,
  overrideTier?: LearnerTier | null
): string {
  if (ctx.guestMode && !node.guestModeSafe) {
    return 'That ledger entry belongs to a private household room. Guest Mode keeps private records sealed.';
  }

  const targetTier: LearnerTier = overrideTier ?? ctx.activeTier;
  const plate = resolvePlateForTier(node, targetTier);

  const isStudyCuration = node.domain !== 'AUDI_Q5_EA888';

  if (ctx.gear === 'ERRAND' || (ctx.modality === 'CAR_DESK' && ctx.speedMph > 35)) {
    if (plate.spokenCarCap) return cleanSentence(plate.spokenCarCap);
    return ensureStewardStatement(
      `${cleanSentence(plate.directAnswer)} ${cleanSentence(plate.stealthProbeStep)}`
    );
  }

  if (ctx.modality === 'POCKET_PDA') {
    if (isStudyCuration) {
      return ensureStewardStatement(
        `Curated principle on ${node.title}: ${cleanSentence(node.principleOrScripture)} Guiding clue: ${cleanSentence(plate.stealthProbeStep)}`
      );
    }
    return ensureStewardStatement(
      `${cleanSentence(plate.directAnswer)} ${cleanSentence(plate.stealthProbeStep)}`
    );
  }

  if (targetTier === 'K_5') {
    const parts = [
      isStudyCuration ? `Anchor clue: ${cleanSentence(node.principleOrScripture)}` : cleanSentence(plate.directAnswer),
      plate.lewisAnalogy ? cleanSentence(plate.lewisAnalogy) : '',
      cleanSentence(plate.stealthProbeStep)
    ].filter(Boolean);
    return ensureStewardStatement(parts.join(' '));
  }

  if (ctx.modality === 'SHIELD_TV_10FT') {
    const parts = [
      isStudyCuration ? `Curated shelf focus — ${node.title}: ${cleanSentence(node.principleOrScripture)}` : cleanSentence(plate.directAnswer),
      plate.lewisAnalogy ? `Pattern bridge: ${cleanSentence(plate.lewisAnalogy)}` : '',
      !isStudyCuration ? `Why it holds true: ${cleanSentence(node.principleOrScripture)}` : '',
      cleanSentence(plate.stealthProbeStep)
    ].filter(Boolean);
    return ensureStewardStatement(parts.join(' '));
  }

  const specPart = plate.depthNoteOrSpec ? ` ${cleanSentence(plate.depthNoteOrSpec)}` : '';
  const analogyPart = plate.lewisAnalogy
    ? ` Pattern bridge: ${cleanSentence(plate.lewisAnalogy)}`
    : '';
  const leadBody = isStudyCuration
    ? `Curated anchor on ${node.title}: ${cleanSentence(node.principleOrScripture)}`
    : `${cleanSentence(plate.directAnswer)} Core principle: ${cleanSentence(node.principleOrScripture)}`;

  switch (ctx.gear) {
    case 'LESSON':
      return ensureStewardStatement(
        `${leadBody}${analogyPart}${specPart} Discovery step: ${cleanSentence(plate.stealthProbeStep)}`
      );
    case 'VOLLEY':
      return ensureStewardStatement(
        `${leadBody}${analogyPart}${specPart} Test the link yourself: ${cleanSentence(plate.stealthProbeStep)}`
      );
    case 'PASTORAL_BROTHER':
      return ensureStewardStatement(
        `${leadBody}${analogyPart} Walk steady with this reflection: ${cleanSentence(plate.stealthProbeStep)}`
      );
  }
}

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'to', 'of', 'in', 'on', 'for', 'with',
  'my', 'me', 'us', 'i', 'you', 'it', 'this', 'that', 'just', 'hey', 'wednesday', 'please'
]);

export function tokenizeAndLemmatize(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9_\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w))
    .map((w) => w.replace(/(ing|ed|es|s)$/, (m) => (w.length > 4 ? '' : m)));
}

export function searchBlueLabelNodes(
  rawQuery: string,
  nodes: readonly BlueLabelNode[],
  guestMode: boolean
): { node: BlueLabelNode; score: number } | null {
  const { normalizedText } = normalizeOfflineTranscript(rawQuery);
  const queryTokens = tokenizeAndLemmatize(normalizedText);
  if (queryTokens.length === 0) return null;

  let best: { node: BlueLabelNode; score: number } | null = null;
  const loweredQuery = normalizedText.toLowerCase();

  for (const node of nodes) {
    if (guestMode && !node.guestModeSafe) continue;

    let score = 0;
    for (const trigger of node.intentTriggers) {
      if (loweredQuery.includes(trigger.toLowerCase())) score += 3.0;
    }

    const keywordSet = new Set(node.keywordsLemmatized.map((k) => k.toLowerCase()));
    for (const token of queryTokens) {
      if (keywordSet.has(token)) score += 1.25;
    }

    if (score > 0 && (!best || score > best.score)) best = { node, score };
  }

  return best && best.score >= 1.25 ? best : null;
}

const WONDER_SEEN_KEY = 'pocket_pda_wonder_seen_ids_v1';

export function spinGoldenOrb(
  wonderNodes: readonly BlueLabelNode[],
  ctx: StewardSessionContext
): { node: BlueLabelNode; spokenText: string; linkedRoomId?: string } | null {
  const safePool = wonderNodes.filter(
    (n) => n.domain === 'WONDER_AND_THESIS' && (!ctx.guestMode || n.guestModeSafe)
  );
  if (safePool.length === 0) return null;

  const sabbath = isSundaySabbath(ctx.now);
  const preferredPool = sabbath
    ? safePool.filter(
        (n) => n.wonderTheme === 'CREATION_SCRIPTURE' || n.wonderTheme === 'BODY_STEWARDSHIP'
      )
    : safePool;
  const activePool = preferredPool.length > 0 ? preferredPool : safePool;

  let seenIds: string[] = [];
  try {
    const raw = localStorage.getItem(WONDER_SEEN_KEY);
    seenIds = raw ? JSON.parse(raw) : [];
  } catch {
    seenIds = [];
  }

  let unseen = activePool.filter((n) => !seenIds.includes(n.id));
  if (unseen.length === 0) {
    seenIds = [];
    unseen = activePool;
  }

  const chosen = unseen[Math.floor(Math.random() * unseen.length)];
  try {
    localStorage.setItem(WONDER_SEEN_KEY, JSON.stringify([...seenIds, chosen.id]));
  } catch {
    // Headless fallback
  }

  return {
    node: chosen,
    spokenText: composeBlueLabelPlate(chosen, ctx),
    linkedRoomId: chosen.linkedRoomId
  };
}

export interface VeronicaRoomHit {
  readonly channelId:
    | '1_SCRIPTURE_ANCHOR'
    | '2_PERSONAL_LIBRARY_86'
    | '3_LEXICON_BLUE_LABEL'
    | '4_TODAY_LEDGER'
    | '5_STILLNESS_FORMATION'
    | '6_AUDI_Q5_GAZETTEER'
    | '7_CONTINUITY_CURSOR';
  readonly roomName: string;
  readonly score: number;
  readonly oneSentenceInsight: string;
  readonly citation?: string;
}

export interface VeronicaChannelProviders {
  queryScriptureAndWwjd: (q: string) => Promise<VeronicaRoomHit | null>;
  queryPersonalLibrary86: (q: string) => Promise<VeronicaRoomHit | null>;
  queryLexiconAndBlueLabel: (
    q: string,
    tier: LearnerTier,
    guestMode: boolean
  ) => Promise<VeronicaRoomHit | null>;
  queryTodayScheduleLedger: (q: string) => Promise<VeronicaRoomHit | null>;
  queryStillnessAndFormation: (q: string) => Promise<VeronicaRoomHit | null>;
  queryAudiQ5AndGazetteer: (q: string) => Promise<VeronicaRoomHit | null>;
  queryContinuityCursor: () => Promise<VeronicaRoomHit | null>;
  auditTinpetReadOnly: (channel: string, query: string, guestMode: boolean) => void;
}

export async function executeVeronicaProtocol(
  rawQuery: string,
  providers: VeronicaChannelProviders,
  ctx: StewardSessionContext
): Promise<{
  spokenBriefing: string;
  unlockedRooms: readonly string[];
  hits: readonly VeronicaRoomHit[];
  pinnedForSignalId?: string;
}> {
  const { normalizedText, tierOverride } = normalizeOfflineTranscript(rawQuery);
  const cleanQuery = normalizedText.replace(EXPLICIT_VERONICA_COMMAND, '').trim() || normalizedText;
  const effectiveTier = tierOverride ?? ctx.activeTier;

  providers.auditTinpetReadOnly('VERONICA_7_CHANNEL_SYNTHESIS', cleanQuery, ctx.guestMode);

  const rawResults = await Promise.all([
    providers.queryScriptureAndWwjd(cleanQuery),
    providers.queryPersonalLibrary86(cleanQuery),
    providers.queryLexiconAndBlueLabel(cleanQuery, effectiveTier, ctx.guestMode),
    ctx.guestMode ? Promise.resolve(null) : providers.queryTodayScheduleLedger(cleanQuery),
    ctx.guestMode ? Promise.resolve(null) : providers.queryStillnessAndFormation(cleanQuery),
    providers.queryAudiQ5AndGazetteer(cleanQuery),
    ctx.guestMode ? Promise.resolve(null) : providers.queryContinuityCursor()
  ]);

  const activeHits = rawResults
    .filter((hit): hit is VeronicaRoomHit => hit !== null && hit.score > 0.15)
    .sort((a, b) => b.score - a.score);

  if (activeHits.length === 0) {
    const pinned = ctx.guestMode
      ? undefined
      : pinQuestionForSignal(cleanQuery, ctx.modality, effectiveTier);
    return {
      spokenBriefing: ctx.guestMode
        ? 'I checked the open rooms of the house and the offline shelves do not hold that topic. Name a specific room or book you want to explore.'
        : 'I checked every room of the house and the offline shelves do not hold that topic. I pinned your question to the signal ledger so the full brief is ready the moment we reconnect.',
      unlockedRooms: [],
      hits: [],
      pinnedForSignalId: pinned?.id
    };
  }

  if (ctx.modality === 'CAR_DESK') {
    const topTwo = activeHits.slice(0, 2);
    const roomNames = topTwo.map((h) => h.roomName).join(' and ');
    const s1 = `Opening the ${roomNames} together, brother.`;
    const s2 = cleanSentence(topTwo[0].oneSentenceInsight);
    const s3 = topTwo[1]
      ? cleanSentence(topTwo[1].oneSentenceInsight)
      : 'Keep your eyes on the road; the full briefing is pinned to your desk for when we park.';

    return {
      spokenBriefing: ensureStewardStatement(`${s1} ${s2} ${s3}`),
      unlockedRooms: topTwo.map((h) => h.roomName),
      hits: activeHits
    };
  }

  const limit = ctx.modality === 'POCKET_PDA' ? 2 : 4;
  const topHits = activeHits.slice(0, limit);
  const roomList = topHits.map((h) => h.roomName).join(', ');
  const body = topHits
    .map((h) => {
      const sentence = cleanSentence(h.oneSentenceInsight);
      return h.citation ? `${sentence.slice(0, -1)} (${h.citation}).` : sentence;
    })
    .join(' ');

  return {
    spokenBriefing: ensureStewardStatement(`Opening ${roomList} together, brother. ${body}`),
    unlockedRooms: topHits.map((h) => h.roomName),
    hits: activeHits
  };
}

let cachedVerticalSliceNodes: BlueLabelNode[] | null = null;
let verticalSliceLoadPromise: Promise<BlueLabelNode[]> | null = null;

export async function loadOfflineVerticalSliceNodesAsync(): Promise<BlueLabelNode[]> {
  if (cachedVerticalSliceNodes && cachedVerticalSliceNodes.length > 0) {
    return cachedVerticalSliceNodes;
  }
  if (verticalSliceLoadPromise) return verticalSliceLoadPromise;
  if (typeof fetch !== 'function') return [];

  verticalSliceLoadPromise = (async () => {
    const urls: string[] = [];
    if (typeof document !== 'undefined' && document.baseURI) {
      try {
        urls.push(new URL('packs/vertical-slice-sample.json', document.baseURI).toString());
      } catch {}
    }
    urls.push('./packs/vertical-slice-sample.json', '/packs/vertical-slice-sample.json');
    for (const url of Array.from(new Set(urls))) {
      try {
        const res = await fetch(url);
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (!res.ok || ct.includes('text/html')) continue;
        const data = (await res.json()) as { nodes?: BlueLabelNode[] };
        if (data && Array.isArray(data.nodes) && data.nodes.length > 0) {
          cachedVerticalSliceNodes = data.nodes;
          return cachedVerticalSliceNodes;
        }
      } catch {}
    }
    verticalSliceLoadPromise = null;
    return cachedVerticalSliceNodes ?? [];
  })();

  return verticalSliceLoadPromise;
}
