export type ArcadeWing = 'KID' | 'PARLOR';

export interface WingScoreRecord {
  readonly bestScore: number;
  readonly difficultyA: boolean;
  readonly updatedAt: number;
}

const PREFIX = 'pocket_pda_arcade_v51';

export function loadWingScore(wing: ArcadeWing, cartridgeId: string): WingScoreRecord {
  if (typeof localStorage === 'undefined') {
    return { bestScore: 0, difficultyA: wing === 'PARLOR', updatedAt: 0 };
  }
  try {
    const raw = localStorage.getItem(`${PREFIX}:${wing}:${cartridgeId}`);
    if (raw) return JSON.parse(raw) as WingScoreRecord;
  } catch {
    // Ignore storage read errors
  }
  return { bestScore: 0, difficultyA: wing === 'PARLOR', updatedAt: 0 };
}

export function saveWingScore(
  wing: ArcadeWing,
  cartridgeId: string,
  score: number,
  difficultyA: boolean,
): WingScoreRecord {
  const prev = loadWingScore(wing, cartridgeId);
  const next: WingScoreRecord = {
    bestScore: Math.max(prev.bestScore, score),
    difficultyA,
    updatedAt: Date.now(),
  };
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(`${PREFIX}:${wing}:${cartridgeId}`, JSON.stringify(next));
    } catch {
      // Ignore storage write errors
    }
  }
  return next;
}
