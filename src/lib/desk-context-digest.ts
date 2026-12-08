import {
  getBookForVerseNumber,
  getCanonTotalVerses,
  loadBibleProgress,
} from './bible-prayer';
import type { Book } from './library-db';
import {
  getEducationStageMeta,
  loadEducationStage,
  loadPdaStore,
  toLocalDateIso,
  type EducationStage,
  type PdaStore,
} from './pda-db';
import { projectScheduleRange } from './schedule-unified';
import { formatDurationCompact, loadUsageStore } from './usage-tracker';
import { loadCachedWeatherSync, type WeatherSnapshot } from './weather-service';
import type { ActiveDeskSnapshot } from './wednesday-desk';

export const MAX_DESK_DIGEST_CHARS = 1500;

export interface DeskContextDigest {
  summaryText: string;
  charCount: number;
  educationStage: EducationStage;
  activeRoom: string;
  timeRhythm: string;
  studyStreakDays: number;
  upcomingCount: number;
  recentNoteTitles: string[];
  bibleSummary: string;
}

function getTimeRhythmLabel(now: Date): string {
  const h = now.getHours();
  if (h < 5) return 'Late Night';
  if (h < 12) return 'Morning';
  if (h < 17) return 'Afternoon';
  if (h < 21) return 'Evening';
  return 'Night';
}

function computeStudyStreakDays(todayIso: string, dailyDates: string[], sessionDates: string[]): number {
  const activeSet = new Set([...dailyDates, ...sessionDates]);
  if (activeSet.size === 0) return 0;
  let streak = 0;
  let cur = new Date(`${todayIso}T12:00:00`);
  for (let i = 0; i < 30; i += 1) {
    const iso = toLocalDateIso(cur);
    if (activeSet.has(iso)) {
      streak += 1;
    } else if (i > 0) {
      break;
    }
    cur.setDate(cur.getDate() - 1);
  }
  return streak;
}

/**
 * Builds Wednesday's bounded DeskContextDigest (<= 1,500 chars).
 * Privacy rule: includes recent note TITLES ONLY, never private note/journal bodies.
 */
export function buildDeskContextDigest(input?: {
  store?: PdaStore;
  books?: Book[];
  deskSnapshot?: ActiveDeskSnapshot;
  educationStage?: EducationStage;
  cachedWeather?: WeatherSnapshot | null;
  now?: Date;
}): DeskContextDigest {
  const now = input?.now ?? new Date();
  const todayIso = toLocalDateIso(now);
  const store = input?.store ?? loadPdaStore();
  const books = input?.books ?? [];
  const educationStage = input?.educationStage ?? loadEducationStage();
  const stageMeta = getEducationStageMeta(educationStage);
  const weather = input?.cachedWeather !== undefined ? input.cachedWeather : loadCachedWeatherSync();
  const usage = loadUsageStore();
  const bible = loadBibleProgress();

  const desk = input?.deskSnapshot;
  const activeRoom =
    desk?.activeModal ||
    (desk?.activeView && desk.activeView !== '/' ? desk.activeView : 'home');
  const timeRhythm = `${getTimeRhythmLabel(now)} (${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`;

  const activeDates = Object.keys(usage.dailyByDate || {});
  const sessionDates = store.sessions.map(s => s.date);
  const studyStreakDays = computeStudyStreakDays(todayIso, activeDates, sessionDates);
  const totalSec = Object.values(usage.totalByFeature || {}).reduce((acc, n) => acc + (Number(n) || 0), 0);

  const upcomingDays = projectScheduleRange(store, todayIso, 3);
  const upcomingItems = upcomingDays.flatMap(d =>
    d.items.map(it => `${d.dateIso.slice(5)} ${it.timeLabel}: ${it.title.slice(0, 40)}`)
  );

  // Privacy guard: ONLY note/journal titles + dates, NEVER note bodies.
  const recentNoteTitles = store.notes
    .slice(0, 5)
    .map(n => (n.title || 'Untitled Note').replace(/\s+/g, ' ').trim().slice(0, 48));

  const bibleTotal = getCanonTotalVerses(bible);
  const pos = getBookForVerseNumber(bible.currentVerse);
  const bibleSummary = `${bible.mode} · ${pos.book.name} (v.${bible.currentVerse}/${bibleTotal})`;

  const lines: string[] = [
    `[DESK CONTEXT DIGEST | Stage: ${stageMeta.label} | Time: ${timeRhythm}]`,
    `Active Room: ${activeRoom}${desk?.readerBook ? ` | Reading: ${desk.readerBook.title} p.${desk.readerBook.currentPage}/${desk.readerBook.totalPages}` : ''}${desk?.activeSubject ? ` | Subject: ${desk.activeSubject.title}` : ''}`,
  ];

  if (weather) {
    const alertTag = weather.alerts[0] ? ` | Alert: ${weather.alerts[0].event}` : '';
    lines.push(
      `Weather (${weather.location.name}): ${weather.current.tempF}°F ${weather.current.conditionLabel} (H:${weather.current.highF}° L:${weather.current.lowF}°)${alertTag}`
    );
  }

  lines.push(
    `Rhythm: ${studyStreakDays}d streak · ${store.sessions.length} study sessions · ${formatDurationCompact(totalSec)} tracked`
  );
  lines.push(`Scripture: ${bibleSummary}`);

  if (books.length > 0) {
    const bookTitles = books.slice(0, 3).map(b => `"${b.title.slice(0, 28)}" (${b.currentPage}/${b.totalPages})`).join(', ');
    lines.push(`Library (${books.length}): ${bookTitles}`);
  }

  if (upcomingItems.length > 0) {
    lines.push(`Upcoming Schedule: ${upcomingItems.slice(0, 4).join(' | ')}`);
  } else {
    lines.push('Upcoming Schedule: Clear next 3 days');
  }

  if (recentNoteTitles.length > 0) {
    lines.push(`Recent Note Titles: ${recentNoteTitles.join(' | ')}`);
  }

  let summaryText = lines.join('\n');
  if (summaryText.length > MAX_DESK_DIGEST_CHARS) {
    summaryText = summaryText.slice(0, MAX_DESK_DIGEST_CHARS - 1).trimEnd() + '…';
  }

  return {
    summaryText,
    charCount: summaryText.length,
    educationStage,
    activeRoom,
    timeRhythm,
    studyStreakDays,
    upcomingCount: upcomingItems.length,
    recentNoteTitles,
    bibleSummary,
  };
}

export function formatDeskContextForSystemPrompt(input?: {
  store?: PdaStore;
  books?: Book[];
  deskSnapshot?: ActiveDeskSnapshot;
  educationStage?: EducationStage;
  cachedWeather?: WeatherSnapshot | null;
  now?: Date;
}): string {
  return buildDeskContextDigest(input).summaryText;
}
