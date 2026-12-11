/**
 * ============================================================================
 * PROGRESSIVE DISCLOSURE ROUTER (3-LAYER OFFLINE INTENT PRE-FILTER)
 * Target: src/lib/disclosure-router.ts
 * ============================================================================
 */

import type {
  BusAddress,
  CapabilityMetadata,
  DisclosureQuery,
  DisclosureResult,
  OSModality,
  ProgressiveDisclosureRouter,
  UnifiedBusCapability,
} from './tinpet-os';

const MIN_DISCLOSED_TOOLS = 3;
const MAX_DISCLOSED_TOOLS = 8;
const DEFAULT_DISCLOSED_TOOLS = 6;

const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'can', 'do', 'for',
  'from', 'get', 'how', 'i', 'in', 'is', 'it', 'me', 'my', 'of', 'on',
  'or', 'please', 'show', 'tell', 'the', 'to', 'what', 'when', 'where',
  'with', 'you',
]);

export type CapabilityLookup = (address: BusAddress) => UnifiedBusCapability | undefined;

export interface DisclosureRouterOptions {
  readonly getCapability: CapabilityLookup;
  readonly isOnline?: () => boolean;
}

export class OfflineDisclosureRouter implements ProgressiveDisclosureRouter {
  private readonly getCapability: CapabilityLookup;
  private readonly isOnline: () => boolean;
  private indexed: readonly CapabilityMetadata[] = [];

  constructor(options: DisclosureRouterOptions) {
    this.getCapability = options.getCapability;
    this.isOnline =
      options.isOnline ?? (() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  }

  public reindex(capabilities: readonly CapabilityMetadata[]): void {
    this.indexed = [...capabilities];
  }

  public async resolve(query: DisclosureQuery): Promise<DisclosureResult> {
    const startedAt = performance.now();
    const online = this.isOnline();
    const budget = clampToolBudget(query.maxTools);

    const eligible = this.indexed.filter(
      (cap) =>
        cap.allowedModalities.includes(query.modality) &&
        (online || cap.offlineCapable),
    );

    const directHit = this.matchTier0(query.rawInput, eligible);
    if (directHit) {
      const cap = this.getCapability(directHit.address);
      const disclosed = cap
        ? [
            {
              address: cap.address,
              summary: cap.summary,
              inputSchema: cap.inputSchema,
              riskTier: cap.riskTier,
            },
          ]
        : [];
      return {
        matchedTier: 'TIER_0_DETERMINISTIC',
        directInvocation: directHit,
        disclosedCapabilities: disclosed,
        totalIndexedCount: this.indexed.length,
        filterLatencyMs: Math.round((performance.now() - startedAt) * 100) / 100,
      };
    }

    const queryTokens = tokenize(query.rawInput);
    const scored = eligible
      .map((meta) => ({
        meta,
        score: this.scoreCapability(meta, queryTokens, query.activeRoomId, query.modality),
      }))
      .sort((a, b) => b.score - a.score);

    const selected = scored.slice(0, budget);
    const disclosedCapabilities: Pick<
      UnifiedBusCapability,
      'address' | 'summary' | 'inputSchema' | 'riskTier'
    >[] = [];

    for (const item of selected) {
      const fullCap = this.getCapability(item.meta.address);
      if (!fullCap) continue;
      disclosedCapabilities.push({
        address: fullCap.address,
        summary: fullCap.summary,
        inputSchema: fullCap.inputSchema,
        riskTier: fullCap.riskTier,
      });
    }

    return {
      matchedTier: 'TIER_1_LOCAL_SLM',
      disclosedCapabilities,
      totalIndexedCount: this.indexed.length,
      filterLatencyMs: Math.round((performance.now() - startedAt) * 100) / 100,
    };
  }

  private matchTier0(
    rawInput: string,
    eligible: readonly CapabilityMetadata[],
  ): { address: BusAddress; args: Record<string, unknown> } | null {
    const trimmed = rawInput.trim();
    if (!trimmed) return null;

    if (trimmed.startsWith('/')) {
      const spaceIdx = trimmed.indexOf(' ');
      const cmd = (spaceIdx === -1 ? trimmed.slice(1) : trimmed.slice(1, spaceIdx)).trim();
      const rest = spaceIdx === -1 ? '' : trimmed.slice(spaceIdx + 1).trim();
      const exact = eligible.find((c) => c.address === cmd);
      if (exact) {
        return { address: exact.address, args: rest ? { query: rest } : {} };
      }
    }

    const lower = trimmed.toLowerCase();
    for (const cap of eligible) {
      if (!cap.uriPatterns || cap.uriPatterns.length === 0) continue;
      for (const pattern of cap.uriPatterns) {
        const normPattern = pattern.toLowerCase();
        if (normPattern.endsWith('*')) {
          const prefix = normPattern.slice(0, -1);
          if (lower.startsWith(prefix)) {
            return {
              address: cap.address,
              args: { uri: trimmed, target: trimmed.slice(prefix.length) },
            };
          }
        } else if (lower === normPattern || lower.startsWith(`${normPattern}&`)) {
          return {
            address: cap.address,
            args: parseQueryStringArgs(trimmed),
          };
        }
      }
    }

    return null;
  }

  private scoreCapability(
    meta: CapabilityMetadata,
    queryTokens: readonly string[],
    activeRoomId: string | null,
    modality: OSModality,
  ): number {
    let score = 0;

    if (activeRoomId && meta.roomOrDeviceId === activeRoomId) {
      score += 6;
    }

    if (modality === 'CAR_DESK' && meta.riskTier === 'READ_ONLY') {
      score += 2;
    }

    if (queryTokens.length === 0) {
      return score + (meta.offlineCapable ? 1 : 0);
    }

    const keywordSet = new Set(meta.keywords.map((k) => k.toLowerCase()));
    const summaryTokens = new Set(tokenize(meta.summary));
    const addressLower = meta.address.toLowerCase();

    for (const token of queryTokens) {
      if (keywordSet.has(token)) {
        score += 5;
      } else if (addressLower.includes(token)) {
        score += 4;
      } else if (summaryTokens.has(token)) {
        score += 2;
      } else {
        for (const kw of keywordSet) {
          if (kw.startsWith(token) || token.startsWith(kw)) {
            score += 2;
            break;
          }
        }
      }
    }

    return score;
  }
}

function clampToolBudget(requested?: number): number {
  if (typeof requested !== 'number' || Number.isNaN(requested)) {
    return DEFAULT_DISCLOSED_TOOLS;
  }
  return Math.min(MAX_DISCLOSED_TOOLS, Math.max(MIN_DISCLOSED_TOOLS, Math.floor(requested)));
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9_]+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

function parseQueryStringArgs(input: string): Record<string, unknown> {
  const qIdx = input.indexOf('?');
  if (qIdx === -1) return {};
  const params = new URLSearchParams(input.slice(qIdx + 1));
  const args: Record<string, unknown> = {};
  params.forEach((value, key) => {
    if (key !== 'action') args[key] = value;
  });
  return args;
}
