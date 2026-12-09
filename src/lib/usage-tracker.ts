import { toLocalDateIso } from './pda-db';

export type TrackedFeature =
  | 'bible'
  | 'library'
  | 'learning'
  | 'office'
  | 'tasks'
  | 'calendar'
  | 'notes'
  | 'reminders'
  | 'contacts'
  | 'dictionary'
  | 'wednesday'
  | 'stillness'
  | 'settings';

export const FEATURE_LABELS: Record<TrackedFeature, string> = {
  bible: 'Holy Bible & Daily Thread',
  library: 'Pocket Library & Reader',
  learning: 'Learning Hub',
  office: 'Sheets, Slides & ZIP',
  tasks: 'Tasks',
  calendar: 'Calendar',
  notes: 'Notes & Journal',
  reminders: 'Reminders & Prayer',
  contacts: 'Contacts',
  dictionary: 'Dictionary & Thesaurus',
  wednesday: 'Wednesday Companion',
  stillness: 'Stillness Studio',
  settings: 'Settings & Insights',
};

export interface UsageStore {
  totalByFeature: Record<string, number>;
  dailyByDate: Record<string, Record<string, number>>;
  lastUpdated: number;
}

const USAGE_KEY = 'pocket-library-usage-v1';

export function loadUsageStore(): UsageStore {
  try {
    const raw = localStorage.getItem(USAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UsageStore>;
      return {
        totalByFeature: parsed.totalByFeature || {},
        dailyByDate: parsed.dailyByDate || {},
        lastUpdated: parsed.lastUpdated || Date.now(),
      };
    }
  } catch {}
  return { totalByFeature: {}, dailyByDate: {}, lastUpdated: Date.now() };
}

export function saveUsageStore(store: UsageStore): void {
  try {
    localStorage.setItem(USAGE_KEY, JSON.stringify(store));
  } catch {}
}

export function recordFeatureSeconds(feature: TrackedFeature, deltaSec: number, dateIso = toLocalDateIso()): void {
  if (deltaSec <= 0) return;
  const store = loadUsageStore();
  store.totalByFeature[feature] = (store.totalByFeature[feature] || 0) + deltaSec;
  if (!store.dailyByDate[dateIso]) store.dailyByDate[dateIso] = {};
  store.dailyByDate[dateIso][feature] = (store.dailyByDate[dateIso][feature] || 0) + deltaSec;
  // Prune daily buckets older than 35 days
  const dates = Object.keys(store.dailyByDate).sort();
  if (dates.length > 35) {
    dates.slice(0, dates.length - 35).forEach(d => delete store.dailyByDate[d]);
  }
  store.lastUpdated = Date.now();
  saveUsageStore(store);
}

export function resetUsageStore(): void {
  saveUsageStore({ totalByFeature: {}, dailyByDate: {}, lastUpdated: Date.now() });
}

export function formatDurationCompact(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${rem}s`;
  return `${rem}s`;
}

export function buildUsageSummaryText(): string {
  const store = loadUsageStore();
  const today = toLocalDateIso();
  const todayMap = store.dailyByDate[today] || {};
  const entries = (Object.keys(FEATURE_LABELS) as TrackedFeature[])
    .map(f => ({
      feature: f,
      label: FEATURE_LABELS[f],
      total: store.totalByFeature[f] || 0,
      today: todayMap[f] || 0,
    }))
    .sort((a, b) => b.total - a.total);
  const grandTotal = entries.reduce((acc, e) => acc + e.total, 0);
  const lines = [
    `POCKET PDA USAGE INSIGHTS (${today})`,
    `Total Active Time: ${formatDurationCompact(grandTotal)}`,
    '',
    ...entries.map(e => `- ${e.label}: ${formatDurationCompact(e.total)} total (${formatDurationCompact(e.today)} today)`),
  ];
  return lines.join('\n');
}
