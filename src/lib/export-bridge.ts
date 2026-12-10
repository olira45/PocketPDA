import type { ExamGoal, Flashcard, SyllabusExtractedItem } from './academic-db';
import type { PdaNote } from './pda-db';
import type { SharePayload } from '../components/ShareSheetModal';

export type GeminiDriveFormat = 'md' | 'txt' | 'csv';

function csvEscape(val: string): string {
  const s = String(val ?? '').replace(/\r?\n/g, ' ');
  return `"${s.replace(/"/g, '""')}"`;
}

function mimeForFormat(fmt: GeminiDriveFormat): string {
  if (fmt === 'md') return 'text/markdown;charset=utf-8';
  if (fmt === 'csv') return 'text/csv;charset=utf-8';
  return 'text/plain;charset=utf-8';
}

export function buildNotesExportPayload(
  notes: PdaNote[],
  format: GeminiDriveFormat,
  dateIso: string
): SharePayload {
  const list = notes.length > 0 ? notes : [];
  if (format === 'csv') {
    const header = 'Title,Kind,Date,Tags,Body';
    const rows = list.map(n =>
      [
        csvEscape(n.title),
        csvEscape(n.kind),
        csvEscape(n.date),
        csvEscape((n.tags || []).join(' ')),
        csvEscape(n.body || ''),
      ].join(',')
    );
    return {
      title: `Pocket PDA Notes (${list.length})`,
      text: [header, ...rows].join('\n'),
      filename: `pocket-pda-notes-${dateIso}.csv`,
      mimeType: mimeForFormat('csv'),
    };
  }

  if (format === 'md') {
    const blocks = list.map(n => {
      const tags = n.tags?.length ? `Tags: ${n.tags.map(t => `#${t}`).join(' ')}` : '';
      return `## ${n.title || 'Untitled Note'}\n- Date: ${n.date} (${n.kind})\n${tags ? `- ${tags}\n` : ''}\n${n.body || '(Empty)'}`;
    });
    return {
      title: `Pocket PDA Notes for Gemini / Drive`,
      text: `# Pocket PDA Notes (${dateIso})\n\n${blocks.join('\n\n---\n\n') || '(No notes selected)'}`,
      filename: `pocket-pda-notes-${dateIso}.md`,
      mimeType: mimeForFormat('md'),
    };
  }

  const txtBlocks = list.map(
    n => `${n.title || 'Untitled Note'} [${n.date}]\n${n.body || '(Empty)'}`
  );
  return {
    title: `Pocket PDA Notes (${dateIso})`,
    text: txtBlocks.join('\n\n====================\n\n') || '(No notes selected)',
    filename: `pocket-pda-notes-${dateIso}.txt`,
    mimeType: mimeForFormat('txt'),
  };
}

export function buildStudyPlanExportPayload(params: {
  syllabusItems?: SyllabusExtractedItem[];
  cards?: Flashcard[];
  examGoals?: ExamGoal[];
  format: GeminiDriveFormat;
  dateIso: string;
}): SharePayload {
  const { syllabusItems = [], cards = [], examGoals = [], format, dateIso } = params;
  if (format === 'csv') {
    const header = 'Section,TitleOrFront,DateOrDeck,DetailsOrBack';
    const rows: string[] = [];
    syllabusItems.forEach(s =>
      rows.push([csvEscape('Syllabus'), csvEscape(s.title), csvEscape(`${s.date} ${s.time}`), csvEscape(s.kind)].join(','))
    );
    examGoals.forEach(e =>
      rows.push([csvEscape('Exam'), csvEscape(e.title), csvEscape(e.examDate), csvEscape(e.course)].join(','))
    );
    cards.forEach(c =>
      rows.push([csvEscape('Flashcard'), csvEscape(c.front), csvEscape(c.deck), csvEscape(c.back)].join(','))
    );
    return {
      title: `Pocket PDA Study Plan & Flashcards (${dateIso})`,
      text: [header, ...rows].join('\n'),
      filename: `pocket-pda-study-plan-${dateIso}.csv`,
      mimeType: mimeForFormat('csv'),
    };
  }

  if (format === 'md') {
    const lines = [`# Pocket PDA Study Plan & Flashcards (${dateIso})`, ''];
    if (syllabusItems.length > 0) {
      lines.push('## Syllabus Items (Mon–Sat Paced)');
      syllabusItems.forEach(s => lines.push(`- [${s.kind}] **${s.title}** — ${s.date} ${s.time}`));
      lines.push('');
    }
    if (examGoals.length > 0) {
      lines.push('## Exam Goals');
      examGoals.forEach(e => lines.push(`- **${e.title}** (${e.course || 'Course'}) — ${e.examDate}`));
      lines.push('');
    }
    if (cards.length > 0) {
      lines.push(`## Flashcards (${cards.length})`);
      cards.slice(0, 60).forEach((c, idx) => lines.push(`${idx + 1}. **${c.front}** → ${c.back} *(${c.deck})*`));
    }
    return {
      title: `Pocket PDA Study Plan for Gemini / Drive`,
      text: lines.join('\n'),
      filename: `pocket-pda-study-plan-${dateIso}.md`,
      mimeType: mimeForFormat('md'),
    };
  }

  const lines = [`POCKET PDA STUDY PLAN (${dateIso})`, ''];
  syllabusItems.forEach(s => lines.push(`[${s.kind}] ${s.date} ${s.time} - ${s.title}`));
  examGoals.forEach(e => lines.push(`[Exam] ${e.examDate} - ${e.title} (${e.course})`));
  cards.slice(0, 60).forEach((c, i) => lines.push(`[Card ${i + 1}] Q: ${c.front} | A: ${c.back}`));
  return {
    title: `Pocket PDA Study Plan (${dateIso})`,
    text: lines.join('\n'),
    filename: `pocket-pda-study-plan-${dateIso}.txt`,
    mimeType: mimeForFormat('txt'),
  };
}

export function buildFeedbackExportPayload(params: {
  category: string;
  message: string;
  context: { room: string; version: string; theme: string; lang: string };
  format: GeminiDriveFormat;
  dateIso: string;
}): SharePayload {
  const { category, message, context, format, dateIso } = params;
  if (format === 'csv') {
    return {
      title: 'Pocket PDA Tester Feedback',
      text: `Date,Category,Room,Version,Theme,Language,Message\n${[
        csvEscape(dateIso),
        csvEscape(category),
        csvEscape(context.room),
        csvEscape(context.version),
        csvEscape(context.theme),
        csvEscape(context.lang),
        csvEscape(message),
      ].join(',')}`,
      filename: `pocket-pda-feedback-${dateIso}.csv`,
      mimeType: mimeForFormat('csv'),
    };
  }
  const text =
    format === 'md'
      ? `# Pocket PDA Tester Feedback (${dateIso})\n- Category: ${category}\n- Room: ${context.room}\n- Version: ${context.version}\n- Theme: ${context.theme}\n- Language: ${context.lang}\n\n## Notes\n${message}`
      : `Pocket PDA Tester Feedback (${dateIso})\nCategory: ${category}\nRoom: ${context.room} | Version: ${context.version} | Theme: ${context.theme} | Lang: ${context.lang}\n\n${message}`;
  return {
    title: 'Pocket PDA Tester Feedback',
    text,
    filename: `pocket-pda-feedback-${dateIso}.${format}`,
    mimeType: mimeForFormat(format),
  };
}
