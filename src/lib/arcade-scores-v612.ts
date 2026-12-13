export type ArcadeWingV612 = 'KID' | 'PARLOR' | 'CAR_DESK' | 'TV_10FT';

export interface GameHighScoreRecord {
  readonly gameId: string;
  readonly wing: ArcadeWingV612;
  readonly highScore: number;
  readonly bestStreak: number;
  readonly fastestMovesOrTime?: number;
  readonly updatedIso: string;
}

const STORAGE_KEY_V612 = 'pocket-pda-universal-highscores-v612';

class UniversalHighScoreVault {
  private cache = new Map<string, GameHighScoreRecord>();

  constructor() {
    this.load();
  }

  private key(wing: ArcadeWingV612, gameId: string): string {
    return `${wing}::${gameId}`;
  }

  private load(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY_V612);
      if (!raw) return;
      for (const rec of JSON.parse(raw) as GameHighScoreRecord[]) {
        this.cache.set(this.key(rec.wing, rec.gameId), rec);
      }
    } catch { /* fresh vault */ }
  }

  private persist(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(STORAGE_KEY_V612, JSON.stringify(Array.from(this.cache.values())));
    } catch { /* quota guard */ }
  }

  public getRecord(wing: ArcadeWingV612, gameId: string): GameHighScoreRecord {
    return this.cache.get(this.key(wing, gameId)) ?? {
      gameId, wing, highScore: 0, bestStreak: 0, updatedIso: new Date().toISOString(),
    };
  }

  public recordScore(
    wing: ArcadeWingV612,
    gameId: string,
    score: number,
    streak = 0,
    movesOrTime?: number,
  ): GameHighScoreRecord {
    const prev = this.getRecord(wing, gameId);
    const updated: GameHighScoreRecord = {
      gameId,
      wing,
      highScore: Math.max(prev.highScore, score),
      bestStreak: Math.max(prev.bestStreak, streak),
      fastestMovesOrTime:
        movesOrTime !== undefined
          ? prev.fastestMovesOrTime !== undefined
            ? Math.min(prev.fastestMovesOrTime, movesOrTime)
            : movesOrTime
          : prev.fastestMovesOrTime,
      updatedIso: new Date().toISOString(),
    };
    this.cache.set(this.key(wing, gameId), updated);
    this.persist();
    return updated;
  }
}

export const universalHighScores = new UniversalHighScoreVault();
export const CLEAN_HARDWARE_PRELOAD_BADGE = '100% Eager Preload · 0ms Offline Switch' as const;
