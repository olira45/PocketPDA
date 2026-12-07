import { parseDelimitedText } from './office-suite';
import { exportDownloadFile, toLocalDateIso, type PdaEvent, type PdaTask, type TaskPriority } from './pda-db';

export interface IcsEventInput {
  title: string;
  description?: string;
  date?: string; // YYYY-MM-DD
  timeHHMM?: string; // HH:MM
  durationMinutes?: number;
  alarmMinutesBefore?: number;
  repeatDaily?: boolean;
  location?: string;
}

function formatIcsLocalStamp(dateIso: string, timeHHMM: string, addMinutes = 0): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const [hh, mm] = (timeHHMM || '09:00').split(':').map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1, hh || 9, mm || 0, 0, 0);
  if (addMinutes) dt.setMinutes(dt.getMinutes() + addMinutes);
  const yyyy = dt.getFullYear();
  const mon = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  const hr = String(dt.getHours()).padStart(2, '0');
  const min = String(dt.getMinutes()).padStart(2, '0');
  return `${yyyy}${mon}${day}T${hr}${min}00`;
}

function escapeIcsText(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

export function buildIcsContent(input: IcsEventInput): string {
  const dateIso = input.date || toLocalDateIso();
  const timeHHMM = input.timeHHMM || '09:00';
  const duration = input.durationMinutes ?? 20;
  const alarmMins = Math.max(0, Math.min(180, input.alarmMinutesBefore ?? 5));
  const dtStart = formatIcsLocalStamp(dateIso, timeHHMM, 0);
  const dtEnd = formatIcsLocalStamp(dateIso, timeHHMM, duration);
  const dtStamp = formatIcsLocalStamp(toLocalDateIso(), '00:00', 0);
  const uid = `pocket-pda-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@pocketlibrary`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Pocket PDA Mark II//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(input.title)}`,
  ];
  if (input.description) lines.push(`DESCRIPTION:${escapeIcsText(input.description)}`);
  if (input.location) lines.push(`LOCATION:${escapeIcsText(input.location)}`);
  if (input.repeatDaily) lines.push('RRULE:FREQ=DAILY');
  lines.push(
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(input.title)}`,
    `TRIGGER:-PT${alarmMins}M`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  );
  return `${lines.join('\r\n')}\r\n`;
}

export function downloadIcsCalendarEvent(input: IcsEventInput, filename?: string): void {
  const safeName =
    filename ||
    `${input.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'pocket-pda-alarm'}.ics`;
  const ics = buildIcsContent(input);
  exportDownloadFile(safeName.endsWith('.ics') ? safeName : `${safeName}.ics`, 'text/calendar;charset=utf-8', ics);
}

function parseIcsDateTime(raw: string): { date: string; time: string } | null {
  const clean = raw.trim().replace(/Z$/i, '');
  const m = clean.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/);
  if (!m) return null;
  const date = `${m[1]}-${m[2]}-${m[3]}`;
  const time = m[4] && m[5] ? `${m[4]}:${m[5]}` : '09:00';
  return { date, time };
}

function unfoldIcsLines(rawText: string): string[] {
  return rawText.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
}

export function importCalendarFromText(rawText: string): PdaEvent[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  // JSON array or { events: [...] }
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as PdaEvent[] | { events?: PdaEvent[] };
      const arr = Array.isArray(parsed) ? parsed : parsed.events;
      if (Array.isArray(arr)) {
        return arr
          .filter(e => e && typeof e.title === 'string' && e.title.trim())
          .map(e => ({
            id: crypto.randomUUID(),
            title: e.title.trim(),
            date: e.date || toLocalDateIso(),
            startTime: e.startTime || '09:00',
            endTime: e.endTime || '10:00',
            category: e.category || 'study',
            location: e.location || '',
            notes: e.notes || 'Imported event',
            createdAt: Date.now(),
          }));
      }
    } catch {}
  }

  // .ics VEVENT parser
  if (/BEGIN:VEVENT/i.test(trimmed)) {
    const lines = unfoldIcsLines(trimmed);
    const out: PdaEvent[] = [];
    let cur: Partial<PdaEvent> | null = null;
    for (const line of lines) {
      if (/^BEGIN:VEVENT/i.test(line)) {
        cur = { category: 'personal', location: '', notes: '' };
        continue;
      }
      if (/^END:VEVENT/i.test(line)) {
        if (cur?.title) {
          out.push({
            id: crypto.randomUUID(),
            title: cur.title,
            date: cur.date || toLocalDateIso(),
            startTime: cur.startTime || '09:00',
            endTime: cur.endTime || '10:00',
            category: cur.category || 'personal',
            location: cur.location || '',
            notes: cur.notes || 'Imported from .ics',
            createdAt: Date.now(),
          });
        }
        cur = null;
        continue;
      }
      if (!cur) continue;
      const idx = line.indexOf(':');
      if (idx < 0) continue;
      const key = line.slice(0, idx).split(';')[0].toUpperCase();
      const val = line.slice(idx + 1).replace(/\\n/g, '\n').replace(/\\,/g, ',').trim();
      if (key === 'SUMMARY') cur.title = val;
      else if (key === 'LOCATION') cur.location = val;
      else if (key === 'DESCRIPTION') cur.notes = val;
      else if (key === 'DTSTART') {
        const dt = parseIcsDateTime(val);
        if (dt) {
          cur.date = dt.date;
          cur.startTime = dt.time;
        }
      } else if (key === 'DTEND') {
        const dt = parseIcsDateTime(val);
        if (dt) cur.endTime = dt.time;
      }
    }
    return out;
  }

  // Plain-text fallback: "YYYY-MM-DD HH:MM Title" or plain line
  const today = toLocalDateIso();
  return trimmed
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean)
    .map(line => {
      const m = line.match(/^(\d{4}-\d{2}-\d{2})(?:\s+(\d{1,2}:\d{2}))?\s+(.+)$/);
      return {
        id: crypto.randomUUID(),
        title: m ? m[3].trim() : line,
        date: m ? m[1] : today,
        startTime: m?.[2] ? m[2].padStart(5, '0') : '09:00',
        endTime: '10:00',
        category: 'study' as const,
        location: '',
        notes: 'Imported from text',
        createdAt: Date.now(),
      };
    });
}

export function importTasksFromText(rawText: string, filename = ''): PdaTask[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];
  const today = toLocalDateIso();

  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as PdaTask[] | { tasks?: PdaTask[] };
      const arr = Array.isArray(parsed) ? parsed : parsed.tasks;
      if (Array.isArray(arr)) {
        return arr
          .filter(t => t && typeof t.title === 'string' && t.title.trim())
          .map(t => ({
            id: crypto.randomUUID(),
            title: t.title.trim(),
            notes: t.notes || '',
            dueDate: t.dueDate || today,
            dueTime: t.dueTime || '',
            priority: (t.priority === 'high' || t.priority === 'low' ? t.priority : 'medium') as TaskPriority,
            completed: Boolean(t.completed),
            createdAt: Date.now(),
          }));
      }
    } catch {}
  }

  if (/BEGIN:VTODO/i.test(trimmed)) {
    const lines = unfoldIcsLines(trimmed);
    const out: PdaTask[] = [];
    let cur: Partial<PdaTask> | null = null;
    for (const line of lines) {
      if (/^BEGIN:VTODO/i.test(line)) {
        cur = { priority: 'medium', completed: false };
        continue;
      }
      if (/^END:VTODO/i.test(line)) {
        if (cur?.title) {
          out.push({
            id: crypto.randomUUID(),
            title: cur.title,
            notes: cur.notes || '',
            dueDate: cur.dueDate || today,
            dueTime: cur.dueTime || '',
            priority: cur.priority || 'medium',
            completed: Boolean(cur.completed),
            createdAt: Date.now(),
          });
        }
        cur = null;
        continue;
      }
      if (!cur) continue;
      const idx = line.indexOf(':');
      if (idx < 0) continue;
      const key = line.slice(0, idx).split(';')[0].toUpperCase();
      const val = line.slice(idx + 1).trim();
      if (key === 'SUMMARY') cur.title = val;
      else if (key === 'DESCRIPTION') cur.notes = val;
      else if (key === 'STATUS' && /COMPLETED/i.test(val)) cur.completed = true;
      else if (key === 'DUE') {
        const dt = parseIcsDateTime(val);
        if (dt) {
          cur.dueDate = dt.date;
          cur.dueTime = dt.time;
        }
      }
    }
    return out;
  }

  if (filename.toLowerCase().endsWith('.csv') || (trimmed.includes(',') && trimmed.split(/\r?\n/)[0].toLowerCase().includes('title'))) {
    const rows = parseDelimitedText(trimmed, ',');
    if (rows.length > 1) {
      const headers = rows[0].map(h => h.trim().toLowerCase());
      const titleIdx = Math.max(0, headers.findIndex(h => /title|task|name|subject/.test(h)));
      const dueIdx = headers.findIndex(h => /due|date/.test(h));
      const prioIdx = headers.findIndex(h => /prio/.test(h));
      const notesIdx = headers.findIndex(h => /note|desc/.test(h));
      const doneIdx = headers.findIndex(h => /done|complete|status/.test(h));
      return rows
        .slice(1)
        .filter(r => r[titleIdx]?.trim())
        .map(r => {
          const rawPrio = (r[prioIdx] || '').toLowerCase();
          const priority: TaskPriority = /high|urgent/.test(rawPrio) ? 'high' : /low/.test(rawPrio) ? 'low' : 'medium';
          const doneVal = (r[doneIdx] || '').toLowerCase();
          return {
            id: crypto.randomUUID(),
            title: r[titleIdx].trim(),
            notes: notesIdx >= 0 ? (r[notesIdx] || '').trim() : '',
            dueDate: dueIdx >= 0 && r[dueIdx]?.trim() ? r[dueIdx].trim() : today,
            dueTime: '',
            priority,
            completed: doneVal === 'true' || doneVal === 'done' || doneVal === 'completed' || doneVal === '1',
            createdAt: Date.now(),
          };
        });
    }
  }

  // Checklist text / markdown
  return trimmed
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean)
    .map(line => {
      const done = /^-\s*\[[xX]\]/.test(line);
      const clean = line.replace(/^(?:-\s*\[[ xX]\]|[-*•]|\d+[.)])\s*/, '').trim();
      return {
        id: crypto.randomUUID(),
        title: clean || line,
        notes: 'Imported task',
        dueDate: today,
        dueTime: '',
        priority: 'medium' as const,
        completed: done,
        createdAt: Date.now(),
      };
    });
}
