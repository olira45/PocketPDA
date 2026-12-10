import type { Book } from './library-db';
import { buildPptxBytes, buildXlsxBytes, parseDelimitedText, serializeDelimited, type SheetData, type SlideItem } from './office-suite';
import { toLocalDateIso, type PdaEvent, type PdaNote, type PdaTask } from './pda-db';
import { callStudyGemini } from './study-helper';
import { addDaysToIso, localIsoFromDate, parseLocalIsoDate, shiftDateOffSunday } from './sabbath';
import { createZipArchive, readZipArchive } from './zip-suite';

export type CitationStyle = 'mla' | 'apa' | 'chicago' | 'bibtex';

export interface Flashcard {
  id: string;
  deck: string;
  front: string;
  back: string;
  sourceBookId?: string;
  page?: number;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  dueAt: number;
  lastReviewedAt?: number | null;
  createdAt: number;
}

export interface ExamGoal {
  id: string;
  title: string;
  course: string;
  examDate: string;
  bookId?: string;
  completed: boolean;
  createdAt: number;
}

export interface SyllabusExtractedItem {
  id: string;
  kind: 'event' | 'task' | 'reminder';
  title: string;
  date: string;
  time: string;
  notes: string;
  selected: boolean;
}

const FLASHCARDS_KEY = 'pocket-library-flashcards-v1';
const EXAMS_KEY = 'pocket-library-exam-goals-v1';

export function loadFlashcards(): Flashcard[] {
  try {
    const raw = localStorage.getItem(FLASHCARDS_KEY);
    return raw ? (JSON.parse(raw) as Flashcard[]) : [];
  } catch {
    return [];
  }
}

export function saveFlashcards(cards: Flashcard[]): void {
  try {
    localStorage.setItem(FLASHCARDS_KEY, JSON.stringify(cards));
  } catch {}
}

export function createFlashcard(input: {
  deck: string;
  front: string;
  back: string;
  sourceBookId?: string;
  page?: number;
}): Flashcard {
  return {
    id: crypto.randomUUID(),
    deck: input.deck.trim() || 'General',
    front: input.front.trim(),
    back: input.back.trim(),
    sourceBookId: input.sourceBookId,
    page: input.page,
    easeFactor: 2.5,
    intervalDays: 0,
    repetitions: 0,
    dueAt: Date.now(),
    lastReviewedAt: null,
    createdAt: Date.now(),
  };
}

// Standard SuperMemo SM-2 algorithm (quality: 0=Again, 2=Hard, 3=Good, 5=Easy)
export function reviewFlashcard(card: Flashcard, quality: 0 | 2 | 3 | 5, now = Date.now()): Flashcard {
  let ef = card.easeFactor || 2.5;
  let reps = card.repetitions || 0;
  let interval = card.intervalDays || 0;

  if (quality < 3) {
    reps = 0;
    interval = quality === 0 ? 0 : 1;
  } else {
    if (reps === 0) interval = 1;
    else if (reps === 1) interval = 6;
    else interval = Math.round(interval * ef);
    if (quality === 5) interval = Math.max(interval + 1, Math.round(interval * 1.2));
    reps += 1;
  }

  ef = Math.max(1.3, ef + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
  const dueAt = interval === 0 ? now + 10 * 60 * 1000 : now + interval * 24 * 60 * 60 * 1000;

  return {
    ...card,
    easeFactor: Number(ef.toFixed(2)),
    intervalDays: interval,
    repetitions: reps,
    dueAt,
    lastReviewedAt: now,
  };
}

export function exportFlashcardsCsv(cards: Flashcard[]): string {
  const rows = [['Deck', 'Front', 'Back', 'IntervalDays', 'EaseFactor'], ...cards.map(c => [c.deck, c.front, c.back, String(c.intervalDays), String(c.easeFactor)])];
  return serializeDelimited(rows, ',');
}

export function importFlashcardsCsv(raw: string, defaultDeck = 'Imported'): Flashcard[] {
  const rows = parseDelimitedText(raw);
  if (rows.length === 0) return [];
  const startIdx = rows[0].some(c => /front|question|term/i.test(c)) ? 1 : 0;
  const out: Flashcard[] = [];
  for (let i = startIdx; i < rows.length; i++) {
    const r = rows[i];
    if (r.length >= 3 && r[1]?.trim() && r[2]?.trim()) {
      out.push(createFlashcard({ deck: r[0]?.trim() || defaultDeck, front: r[1], back: r[2] }));
    } else if (r.length >= 2 && r[0]?.trim() && r[1]?.trim()) {
      out.push(createFlashcard({ deck: defaultDeck, front: r[0], back: r[1] }));
    }
  }
  return out;
}

export function loadExamGoals(): ExamGoal[] {
  try {
    const raw = localStorage.getItem(EXAMS_KEY);
    return raw ? (JSON.parse(raw) as ExamGoal[]) : [];
  } catch {
    return [];
  }
}

export function saveExamGoals(goals: ExamGoal[]): void {
  try {
    localStorage.setItem(EXAMS_KEY, JSON.stringify(goals));
  } catch {}
}

export function calculateReadingPace(
  book: Pick<Book, 'currentPage' | 'totalPages'>,
  targetDateIso: string,
  todayIso = toLocalDateIso()
): {
  daysLeft: number;
  pagesRemaining: number;
  pagesPerDay: number;
  status: 'complete' | 'on-track' | 'due-soon' | 'overdue';
} {
  const pagesRemaining = Math.max(0, (book.totalPages || 0) - (book.currentPage || 0));
  if (pagesRemaining === 0) {
    return { daysLeft: 0, pagesRemaining: 0, pagesPerDay: 0, status: 'complete' };
  }
  const [ty, tm, td] = todayIso.split('-').map(Number);
  const [ey, em, ed] = targetDateIso.split('-').map(Number);
  const start = Date.UTC(ty, (tm || 1) - 1, td || 1);
  const end = Date.UTC(ey, (em || 1) - 1, ed || 1);
  const daysLeft = Math.round((end - start) / 86400000);

  if (daysLeft < 0) {
    return { daysLeft, pagesRemaining, pagesPerDay: pagesRemaining, status: 'overdue' };
  }
  const denom = Math.max(1, daysLeft);
  const pagesPerDay = Math.ceil(pagesRemaining / denom);
  return {
    daysLeft,
    pagesRemaining,
    pagesPerDay,
    status: daysLeft <= 3 ? 'due-soon' : 'on-track',
  };
}

export function formatCitation(
  book: Pick<Book, 'title' | 'author' | 'publisher' | 'year' | 'edition' | 'isbnOrDoi'>,
  style: CitationStyle,
  page?: number,
  quote?: string
): string {
  const author = (book.author || 'Unknown Author').trim();
  const title = (book.title || 'Untitled').trim();
  const year = (book.year || 'n.d.').trim();
  const pub = (book.publisher || 'Independent / Archive').trim();
  const ed = book.edition ? ` ${book.edition.trim()},` : '';
  const pageTag = page ? ` p. ${page}` : '';
  const quotePrefix = quote ? `"${quote.trim()}"\n— ` : '';

  if (style === 'mla') {
    return `${quotePrefix}${author}. *${title}*.${ed} ${pub}, ${year}${page ? `, p. ${page}` : ''}.`;
  }
  if (style === 'apa') {
    return `${quotePrefix}${author} (${year}). *${title}*${book.edition ? ` (${book.edition.trim()})` : ''}. ${pub}.${page ? ` (${pageTag.trim()})` : ''}${book.isbnOrDoi ? ` ${book.isbnOrDoi}` : ''}`;
  }
  if (style === 'chicago') {
    return `${quotePrefix}${author}. *${title}*.${ed} ${pub}, ${year}.${page ? ` ${page}.` : ''}`;
  }
  const key = `${author.split(/\s+/)[0]?.toLowerCase() || 'source'}${year.replace(/\D/g, '') || 'nd'}`;
  const cleanId = book.isbnOrDoi?.trim();
  const idField = cleanId
    ? `,\n  ${cleanId.startsWith('10.') || /doi/i.test(cleanId) ? 'doi' : 'isbn'} = {${cleanId}}`
    : '';
  return `@book{${key},\n  author = {${author}},\n  title = {${title}},\n  publisher = {${pub}},\n  year = {${year}}${book.edition ? `,\n  edition = {${book.edition.trim()}}` : ''}${page ? `,\n  pages = {${page}}` : ''}${idField}\n}`;
}

const MONTH_MAP: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9,
  oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};

function normalizeYearDate(m: number, d: number, y?: number, refDate = new Date()): string {
  const year = y && y >= 2000 ? y : y && y < 100 ? 2000 + y : refDate.getFullYear();
  return `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function parseSyllabusText(rawText: string, refDate = new Date()): SyllabusExtractedItem[] {
  const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const items: SyllabusExtractedItem[] = [];
  const seen = new Set<string>();

  for (const line of lines) {
    let dateIso = '';
    const isoMatch = line.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
    const slashMatch = line.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
    const wordMatch = line.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:,?\s*(\d{4}))?\b/i);

    if (isoMatch) {
      dateIso = `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
    } else if (slashMatch) {
      dateIso = normalizeYearDate(Number(slashMatch[1]), Number(slashMatch[2]), slashMatch[3] ? Number(slashMatch[3]) : undefined, refDate);
    } else if (wordMatch) {
      const mo = MONTH_MAP[wordMatch[1].toLowerCase()];
      if (mo) dateIso = normalizeYearDate(mo, Number(wordMatch[2]), wordMatch[3] ? Number(wordMatch[3]) : undefined, refDate);
    }

    if (!dateIso) continue;
    const timeMatch = line.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
    let time = '09:00';
    if (timeMatch) {
      let hh = Number(timeMatch[1]);
      const mm = Number(timeMatch[2] || '0');
      const ap = timeMatch[3].toLowerCase();
      if (ap === 'pm' && hh < 12) hh += 12;
      if (ap === 'am' && hh === 12) hh = 0;
      time = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    }

    const isEvent =
      /\b(exam|midterm|quiz|lecture|class|office hours|seminar|presentation|lab|final exam)\b/i.test(line) &&
      !/\b(paper|essay|problem set|homework|assignment)\b/i.test(line);
    const title = line.replace(/\s+/g, ' ').slice(0, 90);
    const key = `${dateIso}::${title.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);

    items.push({
      id: `syl-${items.length + 1}-${dateIso}`,
      kind: isEvent ? 'event' : 'task',
      title,
      date: dateIso,
      time,
      notes: 'Extracted from syllabus',
      selected: true,
    });
  }
  return items;
}

export async function parseSyllabusWithGemini(rawText: string, apiKey: string): Promise<SyllabusExtractedItem[]> {
  const prompt = `Extract all exams, assignments, deadlines, readings, and class/office hour dates from this syllabus. Return ONLY a JSON array (no markdown fences) of objects: [{"kind":"event"|"task","title":"...","date":"YYYY-MM-DD","time":"HH:MM","notes":"..."}].\n\nSYLLABUS:\n${rawText.slice(0, 12000)}`;
  const raw = await callStudyGemini(apiKey, prompt);
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  const parsed = JSON.parse(cleaned) as Array<Partial<SyllabusExtractedItem>>;
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter(p => p.title && p.date)
    .map((p, i) => ({
      id: `syl-ai-${i + 1}`,
      kind: p.kind === 'event' ? 'event' : 'task',
      title: String(p.title).trim(),
      date: String(p.date).trim(),
      time: String(p.time || '09:00').trim(),
      notes: String(p.notes || 'Extracted from syllabus').trim(),
      selected: true,
    }));
}

export function buildIcsFromEvents(events: PdaEvent[], calName = 'Pocket PDA Class Schedule'): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', `X-WR-CALNAME:${calName}`, 'PRODID:-//Pocket PDA//EN'];
  for (const ev of events) {
    const d = ev.date.replace(/-/g, '');
    const st = `${ev.startTime.replace(':', '')}00`;
    const et = `${ev.endTime.replace(':', '')}00`;
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${ev.id}@pocketpda.local`);
    lines.push(`SUMMARY:${ev.title}`);
    lines.push(`DTSTART:${d}T${st}`);
    lines.push(`DTEND:${d}T${et}`);
    if (ev.location) lines.push(`LOCATION:${ev.location}`);
    if (ev.notes) lines.push(`DESCRIPTION:${ev.notes.replace(/\n/g, '\\n')}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export async function buildClassPackZip(options: {
  courseName: string;
  instructor: string;
  slides: SlideItem[];
  sheet: SheetData;
  events: PdaEvent[];
  guideText: string;
}): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const pptx = await buildPptxBytes(options.slides);
  const xlsx = await buildXlsxBytes([options.sheet]);
  const ics = buildIcsFromEvents(options.events, options.courseName);
  const manifest = {
    type: 'pocket-pda-class-pack',
    version: 1,
    courseName: options.courseName,
    instructor: options.instructor,
    createdAt: new Date().toISOString(),
  };

  return createZipArchive([
    { name: 'manifest.json', bytes: enc.encode(JSON.stringify(manifest, null, 2)) },
    { name: 'lecture-slides.pptx', bytes: pptx },
    { name: 'rubric-gradebook.xlsx', bytes: xlsx },
    { name: 'class-schedule.ics', bytes: enc.encode(ics) },
    { name: 'study-guide.txt', bytes: enc.encode(options.guideText) },
  ]);
}

export async function inspectClassPackZip(bytes: Uint8Array): Promise<{
  courseName: string;
  instructor: string;
  fileNames: string[];
  icsText?: string;
  guideText?: string;
}> {
  const entries = await readZipArchive(bytes);
  const dec = new TextDecoder('utf-8', { fatal: false });
  let courseName = 'Class Pack';
  let instructor = '';
  const manifestEntry = entries.find(e => e.name === 'manifest.json');
  if (manifestEntry) {
    try {
      const m = JSON.parse(dec.decode(manifestEntry.bytes)) as { courseName?: string; instructor?: string };
      if (m.courseName) courseName = m.courseName;
      if (m.instructor) instructor = m.instructor;
    } catch {}
  }
  const icsEntry = entries.find(e => e.name.endsWith('.ics'));
  const guideEntry = entries.find(e => e.name.endsWith('.txt'));
  return {
    courseName,
    instructor,
    fileNames: entries.map(e => e.name),
    icsText: icsEntry ? dec.decode(icsEntry.bytes) : undefined,
    guideText: guideEntry ? dec.decode(guideEntry.bytes) : undefined,
  };
}

export function syllabusItemsToStoreRecords(
  items: SyllabusExtractedItem[],
  opts: { protectSundayRest?: boolean } = {}
): {
  events: PdaEvent[];
  tasks: PdaTask[];
  shiftedCount: number;
} {
  const protectSundayRest = opts.protectSundayRest ?? true;
  const events: PdaEvent[] = [];
  const tasks: PdaTask[] = [];
  let shiftedCount = 0;

  for (const it of items) {
    if (!it.selected) continue;
    if (it.kind === 'event') {
      const [hh, mm] = (it.time || '09:00').split(':').map(Number);
      const endTime = `${String((hh + 1) % 24).padStart(2, '0')}:${String(mm || 0).padStart(2, '0')}`;
      events.push({
        id: crypto.randomUUID(),
        title: it.title,
        date: it.date,
        startTime: it.time || '09:00',
        endTime,
        category: 'study',
        location: '',
        notes: it.notes,
        createdAt: Date.now(),
      });
    } else {
      const shifted = protectSundayRest
        ? shiftDateOffSunday(it.date, it.title, 'auto')
        : { date: it.date, shiftedFromSunday: false, direction: null };
      if (shifted.shiftedFromSunday) shiftedCount += 1;
      const pacingNote = shifted.shiftedFromSunday
        ? `${it.notes ? `${it.notes} · ` : ''}Mon–Sat pacing (moved off Sun ${it.date})`
        : it.notes;
      tasks.push({
        id: crypto.randomUUID(),
        title: it.title,
        notes: pacingNote,
        dueDate: shifted.date,
        dueTime: it.time || '',
        priority: /exam|midterm|final|paper|essay/i.test(it.title) ? 'high' : 'medium',
        completed: false,
        createdAt: Date.now(),
      });
    }
  }
  return { events, tasks, shiftedCount };
}

export function generateMondaySaturdayStudyPlan(
  items: SyllabusExtractedItem[],
  todayIso = localIsoFromDate()
): PdaTask[] {
  const plan: PdaTask[] = [];
  const seenKey = new Set<string>();

  for (const it of items) {
    if (!it.selected) continue;
    const targetDate = shiftDateOffSunday(it.date, it.title, 'saturday-before').date;
    const offsets = it.kind === 'event' ? [-4, -2, -1] : [-3, -1];
    offsets.forEach((offset, idx) => {
      let candidate = addDaysToIso(targetDate, offset);
      const parsed = parseLocalIsoDate(candidate);
      if (parsed && parsed.getDay() === 0) {
        candidate = addDaysToIso(candidate, -1);
      }
      if (candidate < todayIso) {
        candidate = todayIso;
        const tParsed = parseLocalIsoDate(candidate);
        if (tParsed && tParsed.getDay() === 0) {
          candidate = addDaysToIso(candidate, 1);
        }
      }
      const key = `${candidate}::${it.title.toLowerCase()}::${idx}`;
      if (seenKey.has(key)) return;
      seenKey.add(key);

      plan.push({
        id: crypto.randomUUID(),
        title: `Prep (${idx + 1}/${offsets.length}): ${it.title}`,
        notes: `6-Day Mon–Sat syllabus pacing for ${it.date} (Sundays protected)`,
        dueDate: candidate,
        dueTime: '16:00',
        priority: /exam|midterm|final|paper|essay/i.test(it.title) ? 'high' : 'medium',
        completed: false,
        createdAt: Date.now(),
      });
    });
  }
  return plan;
}

export function buildNoteSummaryForQr(note: Pick<PdaNote, 'title' | 'body' | 'date'>): string {
  return `${note.title} (${note.date})\n${(note.body || '').slice(0, 200)}`.trim();
}
