const FAVORITE_TEAMS_KEY = 'pocket-library-favorite-teams-v1';

export const DEFAULT_FAVORITE_TEAMS: ReadonlyArray<string> = [
  'New England Patriots',
  'Dallas Mavericks',
  'St. Louis Cardinals',
  'Club América',
  'Mexico National Team',
];

export function loadFavoriteTeams(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITE_TEAMS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.every(x => typeof x === 'string')) {
        const clean = parsed.map(x => x.trim()).filter(Boolean);
        if (clean.length > 0) return clean;
      }
    }
  } catch {}
  return [...DEFAULT_FAVORITE_TEAMS];
}

export function saveFavoriteTeams(teams: string[]): string[] {
  const clean = Array.from(new Set(teams.map(t => t.trim()).filter(Boolean))).slice(0, 12);
  const next = clean.length > 0 ? clean : [...DEFAULT_FAVORITE_TEAMS];
  try {
    localStorage.setItem(FAVORITE_TEAMS_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export function resetFavoriteTeams(): string[] {
  try {
    localStorage.removeItem(FAVORITE_TEAMS_KEY);
  } catch {}
  return [...DEFAULT_FAVORITE_TEAMS];
}

export function isSportsPrompt(query: string, teams = loadFavoriteTeams()): boolean {
  const lower = query.toLowerCase();
  if (
    /\b(nfl|nba|mlb|nhl|mls|fifa|uefa|liga\s*mx|world\s*cup|super\s*bowl|playoffs?|roster|lineup|quarterback|qb|point\s*guard|pitcher|striker|touchdown|home\s*run|three[-\s]*pointer|fantasy\s*(?:football|basketball|baseball|sports|matchup)|point\s*spread|moneyline|over\/?under|sports\s*betting|patriots|pats|mavericks|mavs|st\.?\s*louis\s*cardinals|cardinals\s*baseball|club\s*am[eé]rica|las\s*[aá]guilas|el\s*tri|mexico\s*national\s*team|selecci[oó]n\s*mexicana)\b/i.test(
      lower
    )
  ) {
    return true;
  }
  return teams.some(t => {
    const normTeam = t.toLowerCase().replace(/[^a-z0-9áéíóúüñ\s]/gi, '').trim();
    if (!normTeam) return false;
    if (lower.includes(normTeam)) return true;
    const words = normTeam.split(/\s+/).filter(w => w.length >= 5 && !['national', 'club', 'louis'].includes(w));
    return words.some(w => new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(lower));
  });
}

export function buildSportsPersonalityRule(teams = loadFavoriteTeams()): string {
  return [
    'Truth-First Sports Rule: Always state objective facts, exact odds, real house edge, and honest roster/stat reality with zero biased distortion.',
    `User Favorite Teams Profile: ${teams.join(', ')}. Since this topic is sports, weave in light, respectful fandom flavor where natural without distorting facts or odds.`,
  ].join(' ');
}

export function parseFavoriteTeamsCommand(
  raw: string
): { action: 'list' | 'set' | 'add' | 'reset'; teams?: string[] } | null {
  const q = raw.trim();
  if (/^(?:show|list|what are)\s+(?:my\s+)?favorite\s+teams\??$/i.test(q)) return { action: 'list' };
  if (/^reset\s+(?:my\s+)?favorite\s+teams$/i.test(q)) return { action: 'reset' };
  const setM = q.match(/^(?:set|update)\s+(?:my\s+)?favorite\s+teams\s*[:\-]\s*(.+)$/i);
  if (setM) {
    const list = setM[1].split(/[,;]+/).map(s => s.trim()).filter(Boolean);
    if (list.length > 0) return { action: 'set', teams: list };
  }
  const addM = q.match(/^add\s+favorite\s+team\s*[:\-]?\s*(.+)$/i);
  if (addM) {
    const team = addM[1].trim();
    if (team) return { action: 'add', teams: [team] };
  }
  return null;
}
