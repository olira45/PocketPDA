// 7-Letter Word Rack engine: Balanced playable deals verified cleanly against exact letter counts,
// Scrabble-style scoring, offline dictionary lookup, and gentlemanly AI turn pacing.

import { lookupWordOffline, lookupWordOfflineAsync } from './dictionary';

const LETTER_POINTS: Record<string, number> = {
  A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3,
  N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10,
};

export interface WordRackBank {
  id: string;
  letters: [string, string, string, string, string, string, string];
  playableWords: string[];
  stretchWord: string; // 6 or 7 letter bonus word
}

// Curated balanced racks: 2-3 vowels, max 2 of any single letter, every word strictly spellable from the rack!
const RAW_RACK_BANKS: Array<{
  id: string;
  letters: [string, string, string, string, string, string, string];
  candidates: string[];
}> = [
  {
    id: 'planets',
    letters: ['P', 'L', 'A', 'N', 'E', 'T', 'S'],
    candidates: ['PLANETS', 'PLANET', 'PLANTS', 'PLATES', 'STAPLE', 'SLATE', 'STALE', 'LEAST', 'STEAL', 'PLANE', 'PLANT', 'PLATE', 'PANTS', 'TAPES', 'PALES', 'NEAT', 'SEAT', 'TAPE', 'LATE', 'STEP', 'PAST', 'SNAP', 'ARTS'],
  },
  {
    id: 'reading',
    letters: ['R', 'E', 'A', 'D', 'I', 'N', 'G'],
    candidates: ['READING', 'EARING', 'GRAIN', 'GRADE', 'ANGER', 'RANGE', 'DRAIN', 'REIGN', 'GRAND', 'GRIND', 'AGED', 'DARE', 'DEAR', 'EARN', 'GAIN', 'GEAR', 'NEAR', 'RAIN', 'READ', 'RING', 'RIDE'],
  },
  {
    id: 'gardens',
    letters: ['G', 'A', 'R', 'D', 'E', 'N', 'S'],
    candidates: ['GARDENS', 'DANGERS', 'GARDEN', 'DANGER', 'RANGES', 'GRAND', 'RANGE', 'GRADE', 'ANGER', 'SNARE', 'DARE', 'DEAR', 'EARN', 'NEAR', 'READ', 'SAND', 'SAGE', 'SEND'],
  },
  {
    id: 'masters',
    letters: ['M', 'A', 'S', 'T', 'E', 'R', 'S'],
    candidates: ['MASTERS', 'STREAMS', 'STREAM', 'MASTER', 'SMART', 'STEAM', 'TEARS', 'RATES', 'STARE', 'TAMER', 'TEAMS', 'SEATS', 'RATE', 'STAR', 'REST', 'SEAT', 'TEAM', 'MARS', 'EAST'],
  },
  {
    id: 'teacher',
    letters: ['T', 'E', 'A', 'C', 'H', 'E', 'R'],
    candidates: ['TEACHER', 'HEATER', 'CREATE', 'HEART', 'EARTH', 'REACH', 'TEACH', 'CHEAT', 'TRACE', 'REACT', 'CARE', 'CART', 'CHAT', 'EACH', 'HATE', 'HEAT', 'RATE', 'RACE', 'TEAR', 'TREE'],
  },
  {
    id: 'chapter',
    letters: ['C', 'H', 'A', 'P', 'T', 'E', 'R'],
    candidates: ['CHAPTER', 'CARPET', 'PREACH', 'HEART', 'EARTH', 'CHART', 'REACH', 'TRACE', 'CHEAT', 'PEACH', 'CARE', 'CART', 'CHAP', 'CHAT', 'PACE', 'PART', 'PATH', 'RACE', 'RATE', 'TEAR'],
  },
  {
    id: 'candles',
    letters: ['C', 'A', 'N', 'D', 'L', 'E', 'S'],
    candidates: ['CANDLES', 'CANDLE', 'CLANS', 'CLEAN', 'DANCE', 'LANCE', 'SCALE', 'LANDS', 'LEADS', 'CLAD', 'CASE', 'DEAL', 'LAND', 'LANE', 'LEAD', 'LEND', 'SALE', 'SAND', 'SEAL', 'SLED'],
  },
  {
    id: 'wonders',
    letters: ['W', 'O', 'N', 'D', 'E', 'R', 'S'],
    candidates: ['WONDERS', 'WONDER', 'OWNERS', 'CROWN', 'DROWN', 'OWNER', 'SWORD', 'WORDS', 'SNORE', 'DOWN', 'DREW', 'NEWS', 'NODE', 'ROSE', 'SEND', 'SNOW', 'SORE', 'WORD', 'WORN'],
  },
  {
    id: 'silence',
    letters: ['S', 'I', 'L', 'E', 'N', 'C', 'E'],
    candidates: ['SILENCE', 'LICENSE', 'LINES', 'SLICE', 'SINCE', 'SCENE', 'NIECE', 'LENS', 'LINE', 'LICE', 'NICE', 'NINE', 'SEEN', 'SINE'],
  },
  {
    id: 'stories',
    letters: ['S', 'T', 'O', 'R', 'I', 'E', 'S'],
    candidates: ['STORIES', 'SISTER', 'RESORT', 'TIRES', 'STORE', 'RIOTS', 'ROAST', 'ROSES', 'SORT', 'ROSE', 'REST', 'RIOT', 'SITE', 'SIZE', 'TIER', 'TIRE', 'TOES', 'TOSS'],
  },
];

export function canSpellFromRack(rawWord: string, rackLetters: string[]): boolean {
  const w = rawWord.trim().toUpperCase().replace(/[^A-Z]/g, '');
  if (w.length < 3 || w.length > rackLetters.length) return false;
  const counts = new Map<string, number>();
  for (const ch of rackLetters) {
    const u = ch.toUpperCase();
    counts.set(u, (counts.get(u) ?? 0) + 1);
  }
  for (const ch of w) {
    const left = counts.get(ch) ?? 0;
    if (left <= 0) return false;
    counts.set(ch, left - 1);
  }
  return true;
}

export function scoreWordOnRack(rawWord: string): number {
  const w = rawWord.trim().toUpperCase().replace(/[^A-Z]/g, '');
  let base = 0;
  for (const ch of w) base += LETTER_POINTS[ch] ?? 1;
  if (w.length === 6) base += 15;
  if (w.length >= 7) base += 35;
  return base;
}

export const PLAYABLE_RACK_BANKS: WordRackBank[] = RAW_RACK_BANKS.map(bank => {
  const verified = Array.from(
    new Set(bank.candidates.map(w => w.toUpperCase()).filter(w => canSpellFromRack(w, bank.letters)))
  );
  const stretchWord = verified.find(w => w.length === 7) || verified.find(w => w.length >= 6) || verified[0] || '';
  return {
    id: bank.id,
    letters: bank.letters,
    playableWords: verified,
    stretchWord,
  };
});

export function dealWordRack(previousId?: string): WordRackBank {
  const pool = PLAYABLE_RACK_BANKS.filter(b => b.id !== previousId);
  const chosen = pool[Math.floor(Math.random() * pool.length)] || PLAYABLE_RACK_BANKS[0];
  return chosen;
}

export function getLetterScore(ch: string): number {
  return LETTER_POINTS[ch.toUpperCase()] ?? 1;
}

export async function validateRackWordSubmission(
  rawWord: string,
  bank: WordRackBank
): Promise<{ valid: boolean; reason?: string; word: string; points: number }> {
  const word = rawWord.trim().toUpperCase().replace(/[^A-Z]/g, '');
  if (word.length < 3) {
    return { valid: false, reason: 'Use at least 3 tiles from your rack.', word, points: 0 };
  }
  if (!canSpellFromRack(word, bank.letters)) {
    return { valid: false, reason: 'That word uses a tile or duplicate count not on the rack.', word, points: 0 };
  }
  if (bank.playableWords.includes(word)) {
    return { valid: true, word, points: scoreWordOnRack(word) };
  }
  const syncDict = lookupWordOffline(word.toLowerCase(), 'en');
  if (syncDict) {
    return { valid: true, word, points: scoreWordOnRack(word) };
  }
  const vaultDict = await lookupWordOfflineAsync(word.toLowerCase(), 'en');
  if (vaultDict) {
    return { valid: true, word, points: scoreWordOnRack(word) };
  }
  return { valid: false, reason: `"${word}" is not in the offline lexicon for this rack.`, word, points: 0 };
}

/**
 * Gentleman AI pacing: on early turns Wednesday picks crisp 4–5 letter unfound words
 * rather than sniping the 7-letter stretch word immediately on Turn 1.
 */
export function pickWednesdayRackWord(
  bank: WordRackBank,
  alreadyFound: string[],
  turnCount: number
): { word: string; points: number; remark: string } | null {
  const used = new Set(alreadyFound.map(w => w.toUpperCase()));
  const available = bank.playableWords.filter(w => !used.has(w.toUpperCase()));
  if (available.length === 0) return null;

  let pick: string | undefined;
  if (turnCount < 3) {
    pick =
      available.find(w => w.length === 4 || w.length === 5) ||
      available.find(w => w.length < 6) ||
      available[0];
  } else {
    pick = available.find(w => w.length >= 6) || available[0];
  }
  const pts = scoreWordOnRack(pick);
  const remark =
    pick.length >= 7
      ? `Spotted the full seven-letter stretch: ${pick} (+${pts}). Neat rack balance.`
      : `Playing ${pick} for ${pts} points—saving plenty of letter combinations on the tray.`;
  return { word: pick, points: pts, remark };
}

export function isSpoilerRackOrder(order: number[], bank: WordRackBank): boolean {
  if (order.length !== bank.letters.length) return true;
  if (order.every((v, idx) => v === idx)) return true;
  const word = order.map(idx => bank.letters[idx] || '').join('').toUpperCase();
  return bank.playableWords.some(w => w.length === 7 && w.toUpperCase() === word);
}

export function createScrambledRackOrder(bank: WordRackBank): number[] {
  const base = [0, 1, 2, 3, 4, 5, 6];
  for (let attempt = 0; attempt < 40; attempt++) {
    const candidate = base.slice();
    for (let i = candidate.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [candidate[i], candidate[j]] = [candidate[j], candidate[i]];
    }
    if (!isSpoilerRackOrder(candidate, bank)) return candidate;
  }
  // Guaranteed deterministic non-spoiler fallback permutation
  const fallback = [3, 6, 1, 5, 0, 4, 2];
  return isSpoilerRackOrder(fallback, bank) ? [6, 4, 2, 0, 5, 3, 1] : fallback;
}
