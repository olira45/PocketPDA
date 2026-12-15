// src/lib/wednesday-identity.ts — Mark III & Mark VI Colossal (v6.1.3)
// Canonical Steward Identity, Unified 5-Stage Education Tiers, Spiritual Guardrails & Pin-It-for-Signal

export const WEDNESDAY_IDENTITY = {
  callSign: 'W.E.D.N.E.S.D.A.Y.',
  /** Formal engineering designation (Commit #039) — used in System Check & technical specs */
  formalAcronym:
    'Work-based Engine, Data Networking, Execution System, Disciplined, and Analysis Yielding',
  /** Warm parlor greeting — used in HouseWelcomeBanner & WednesdayParlor */
  houseGreetingAcronym:
    'Working Everyday Data Network Engine System Designed And Yours',
  personaPronouns: 'he/him',
  stewardRole: 'Humble steward of the House; Christ remains the sole Cornerstone.',
  releaseTag: 'MarkVI-Colossal-V6.1.3'
} as const;

export type OSModality =
  | 'POCKET_PDA'
  | 'CAR_DESK'
  | 'SHIELD_TV_10FT'
  | 'POCKET_STATION_DOCK';

export type LearnerTier =
  | 'K_5'
  | 'G6_8'
  | 'G9_12'
  | 'UNDERGRAD_TRADE'
  | 'POST_GRAD';

export type WednesdayGear =
  | 'ERRAND'
  | 'LESSON'
  | 'VOLLEY'
  | 'PASTORAL_BROTHER';

/**
 * Maps legacy Education Stage identifiers from learning-hub.ts / desk-context-digest.ts
 * directly onto the unified 5-Tier Ladder so Learning Hub and W.E.D.N.E.S.D.A.Y. never disagree.
 */
export function normalizeEducationStageToTier(rawStage: string | undefined | null): LearnerTier {
  const s = (rawStage ?? '').toLowerCase().trim();
  if (s === 'k_5' || s === 'k-5' || s === 'kids' || s === 'elem_lower' || s === 'elementary' || s === 'stage_1') return 'K_5';
  if (s === 'g6_8' || s === '6-8' || s === 'middle' || s === 'middle_school' || s === 'stage_2') return 'G6_8';
  if (s === 'g9_12' || s === '9-12' || s === 'high' || s === 'high_school' || s === 'highschool' || s === 'stage_3') return 'G9_12';
  if (s === 'post_grad' || s === 'post-grad' || s === 'postgrad' || s === 'post_graduate' || s === 'graduate' || s === 'stage_5') {
    return 'POST_GRAD';
  }
  return 'UNDERGRAD_TRADE';
}

export const LEARNER_TIER_LABELS: Readonly<Record<LearnerTier, { short: string; roleTitle: string }>> = {
  K_5: { short: 'K–5', roleTitle: 'Wonder-Filled Storyteller' },
  G6_8: { short: '6–8', roleTitle: 'Honest Coach' },
  G9_12: { short: '9–12', roleTitle: 'Sparring Mentor' },
  UNDERGRAD_TRADE: { short: 'Undergrad & Trade', roleTitle: 'Master Craftsman' },
  POST_GRAD: { short: 'Post-Grad', roleTitle: 'Quiet Colleague' }
};

/**
 * Strictly separated spiritual calendars — never combined in one enum or array.
 */
export const CHRISTIAN_LITURGY_HOURS = ['LAUDS', 'SEXT', 'VESPERS', 'COMPLINE'] as const;
export const SOLAR_PRAYER_WINDOWS = ['FAJR', 'DHUHR', 'ASR', 'MAGHRIB', 'ISHA'] as const;

/**
 * CI-2 Walk-Away Handoff Cursor (synced across PocketSyncVault / MedalStateLayer)
 */
export interface TinpetContinuityCursor {
  readonly hlcTimestamp: string;
  readonly sourceModality: OSModality;
  readonly activeRoomId: string;
  readonly activeTier: LearnerTier;
  readonly guestMode: boolean;
  readonly activeResourceId?: string;
  readonly positionOffset?: number;
  readonly summaryLabel: string;
}

/**
 * Guarantees clean sentence termination with zero double periods (".."),
 * preserves decimals like 0.5 qt / 4.6L, and strips accidental trailing question sentences.
 */
export function ensureStewardStatement(rawText: string, stripTrailingQuestion = true): string {
  const trimmed = rawText.trim();
  if (!trimmed) return '';
  const sentences = trimmed.split(/(?<=[.!?])\s+/).filter(Boolean);
  if (stripTrailingQuestion && sentences.length > 1) {
    const last = sentences[sentences.length - 1].trim();
    if (last.endsWith('?')) {
      sentences.pop();
    }
  }
  return sentences
    .map((s) => `${s.trim().replace(/[.!?]+$/, '')}.`)
    .join(' ');
}

/**
 * "Pin It for Signal" — Offline Miss Ledger
 */
export interface PinnedSignalQuery {
  readonly id: string;
  readonly query: string;
  readonly capturedAtIso: string;
  readonly modality: OSModality;
  readonly tier: LearnerTier;
  readonly status: 'PENDING_SIGNAL' | 'RESOLVED';
  readonly resolvedNote?: string;
}

const PINNED_SIGNAL_STORAGE_KEY = 'pocket_pda_pin_for_signal_v1';

export function pinQuestionForSignal(
  query: string,
  modality: OSModality,
  tier: LearnerTier
): PinnedSignalQuery {
  const entry: PinnedSignalQuery = {
    id: `pin_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    query: query.trim(),
    capturedAtIso: new Date().toISOString(),
    modality,
    tier,
    status: 'PENDING_SIGNAL'
  };

  try {
    const existing = getPinnedSignalQueries();
    const deduped = [
      entry,
      ...existing.filter((item) => item.query.toLowerCase() !== entry.query.toLowerCase())
    ].slice(0, 50);
    localStorage.setItem(PINNED_SIGNAL_STORAGE_KEY, JSON.stringify(deduped));
  } catch {
    // Storage unavailable in headless test mode
  }

  return entry;
}

export function getPinnedSignalQueries(): PinnedSignalQuery[] {
  try {
    const raw = localStorage.getItem(PINNED_SIGNAL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function isSundaySabbath(now: Date = new Date()): boolean {
  return now.getDay() === 0;
}
