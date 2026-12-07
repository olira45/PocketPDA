import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildClassPackZip,
  calculateReadingPace,
  createFlashcard,
  exportFlashcardsCsv,
  formatCitation,
  importFlashcardsCsv,
  inspectClassPackZip,
  parseSyllabusText,
  reviewFlashcard,
  syllabusItemsToStoreRecords,
} from '../src/lib/academic-db';
import { BIBLE_BOOKS_66, BIBLE_CANONS } from '../src/lib/bible-prayer';
import { importCalendarFromText, importTasksFromText } from '../src/lib/importers';
import { generateForgeDocxBytes, generateForgePdfBytes, generateForgePptxBytes } from '../src/lib/document-forge';
import { buildPptxBytes, buildXlsxBytes, parseDelimitedText } from '../src/lib/office-suite';
import { APP_RELEASE_LABEL, EMPTY_PDA_STORE } from '../src/lib/pda-db';
import { generateQrMatrix, generateQrSvg } from '../src/lib/qr-code';
import {
  buildDocumentFromPassages,
  parseTextWithCitations,
  retrieveGroundedPassages,
  runSourceNotebookQuery,
} from '../src/lib/source-notebook';
import {
  LEARNER_POSITIONING,
  clearTestedFeatureMap,
  collectSystemCheckSnapshot,
  formatSystemCheckReport,
  toggleFeatureTested,
} from '../src/lib/system-check';
import { WEDNESDAY_ACRONYM, WEDNESDAY_FULL_NAME, runWednesdayCommand } from '../src/lib/wednesday';
import { createZipArchive, readZipArchive } from '../src/lib/zip-suite';

test('66-book Bible canon sums to 31,102 verses (23,145 OT + 7,957 NT)', () => {
  assert.equal(BIBLE_BOOKS_66.length, 66);
  const ot = BIBLE_BOOKS_66.filter(b => b.testament === 'OT').reduce((sum, b) => sum + b.verses, 0);
  const nt = BIBLE_BOOKS_66.filter(b => b.testament === 'NT').reduce((sum, b) => sum + b.verses, 0);
  assert.equal(ot, BIBLE_CANONS.protestant.otVerses);
  assert.equal(nt, BIBLE_CANONS.protestant.ntVerses);
  assert.equal(ot + nt, 31102);
});

test('SM-2 spaced-repetition schedules intervals accurately', () => {
  const card0 = createFlashcard({ deck: 'Bio 101', front: 'ATP role', back: 'Cellular energy currency' });
  assert.equal(card0.repetitions, 0);
  const card1 = reviewFlashcard(card0, 3, 1_000_000);
  assert.equal(card1.repetitions, 1);
  assert.equal(card1.intervalDays, 1);

  const card2 = reviewFlashcard(card1, 3, 2_000_000);
  assert.equal(card2.repetitions, 2);
  assert.equal(card2.intervalDays, 6);

  const cardEasy = reviewFlashcard(card2, 5, 3_000_000);
  assert.ok(cardEasy.intervalDays >= 15);

  const cardAgain = reviewFlashcard(cardEasy, 0, 4_000_000);
  assert.equal(cardAgain.repetitions, 0);
  assert.equal(cardAgain.intervalDays, 0);
});

test('Flashcard CSV round-trip preserves deck, front, and back', () => {
  const c1 = createFlashcard({ deck: 'Spanish', front: 'amanecer', back: 'dawn' });
  const c2 = createFlashcard({ deck: 'French', front: 'lumière', back: 'light' });
  const csv = exportFlashcardsCsv([c1, c2]);
  const imported = importFlashcardsCsv(csv);
  assert.equal(imported.length, 2);
  assert.equal(imported[0].deck, 'Spanish');
  assert.equal(imported[0].front, 'amanecer');
  assert.equal(imported[1].back, 'light');
});

test('Reading pace calculator computes pages/day and statuses', () => {
  const book = { currentPage: 40, totalPages: 140 };
  const onTrack = calculateReadingPace(book, '2026-03-11', '2026-03-01');
  assert.equal(onTrack.daysLeft, 10);
  assert.equal(onTrack.pagesRemaining, 100);
  assert.equal(onTrack.pagesPerDay, 10);
  assert.equal(onTrack.status, 'on-track');

  const dueSoon = calculateReadingPace(book, '2026-03-03', '2026-03-01');
  assert.equal(dueSoon.status, 'due-soon');
  assert.equal(dueSoon.pagesPerDay, 50);

  const overdue = calculateReadingPace(book, '2026-02-25', '2026-03-01');
  assert.equal(overdue.status, 'overdue');

  const done = calculateReadingPace({ currentPage: 140, totalPages: 140 }, '2026-03-11', '2026-03-01');
  assert.equal(done.status, 'complete');
});

test('Citations format accurately in MLA, APA, Chicago, and BibTeX', () => {
  const book = {
    title: 'Introduction to Philosophy',
    author: 'Jane Doe',
    publisher: 'Academic Press',
    year: '2024',
    edition: '2nd ed.',
    isbnOrDoi: '978-0-12-345678-9',
  };
  const mla = formatCitation(book, 'mla', 42);
  const apa = formatCitation(book, 'apa', 42);
  const chi = formatCitation(book, 'chicago', 42);
  const bib = formatCitation(book, 'bibtex');

  assert.match(mla, /Jane Doe\..*Academic Press.*2024.*p\. 42/);
  assert.match(apa, /Jane Doe \(2024\)/);
  assert.match(chi, /Academic Press, 2024.*42\./);
  assert.match(bib, /^@book\{/);
  assert.match(bib, /isbn\s*=\s*\{978-0-12-345678-9\}/);
});

test('Syllabus parser extracts tasks, events, and converts cleanly into store records', () => {
  const sample = `
02/18/2026 Problem Set 1 Due
Mar 12, 2026 Midterm Exam at 10:30am
2026-05-04 Final Research Paper Due
`;
  const items = parseSyllabusText(sample, new Date('2026-01-15T12:00:00Z'));
  assert.equal(items.length, 3);
  assert.equal(items[0].date, '2026-02-18');
  assert.equal(items[1].kind, 'event');
  assert.equal(items[1].time, '10:30');
  assert.equal(items[2].date, '2026-05-04');

  const { events, tasks } = syllabusItemsToStoreRecords(items);
  assert.equal(events.length, 1);
  assert.equal(tasks.length, 2);
  assert.equal(tasks[1].priority, 'high');
});

test('QR code generator produces valid square matrix and SVG', () => {
  const matrix = generateQrMatrix('https://openstax.org/subjects');
  assert.ok(matrix.length >= 21);
  assert.equal(matrix.length, matrix[0].length);
  const svg = generateQrSvg('Study note QR test', 180);
  assert.match(svg, /^<svg /);
  assert.match(svg, /<\/svg>$/);
});

test('ZIP, XLSX, PPTX, ICS, and Class Pack bundle round-trip cleanly', async () => {
  const enc = new TextEncoder();
  const zipBytes = await createZipArchive([
    { name: 'hello.txt', bytes: enc.encode('Pocket PDA Test') },
  ]);
  const zipEntries = await readZipArchive(zipBytes);
  assert.equal(zipEntries.length, 1);
  assert.equal(new TextDecoder().decode(zipEntries[0].bytes), 'Pocket PDA Test');

  const dec = new TextDecoder();
  const xlsxBytes = await buildXlsxBytes([
    { name: 'Scores', rows: [['Name', 'Score'], ['Alice', '98']] },
  ]);
  const xlsxEntries = await readZipArchive(xlsxBytes);
  const sheetXml = xlsxEntries.find(e => e.name.includes('sheet1.xml'));
  assert.ok(sheetXml);
  assert.match(dec.decode(sheetXml.bytes), /Alice/);
  assert.match(dec.decode(sheetXml.bytes), /98/);

  const pptxBytes = await buildPptxBytes([
    { id: 's1', title: 'Week 1', bullets: ['Syllabus review', 'Key definitions'], notes: '' },
  ]);
  const pptxEntries = await readZipArchive(pptxBytes);
  const slideXml = pptxEntries.find(e => e.name.includes('slide1.xml'));
  assert.ok(slideXml);
  assert.match(dec.decode(slideXml.bytes), /Week 1/);
  assert.match(dec.decode(slideXml.bytes), /Syllabus review/);
  assert.equal(parseDelimitedText('a,b\n1,2')[1][1], '2');

  const packBytes = await buildClassPackZip({
    courseName: 'PHIL 101',
    instructor: 'Dr. Rivera',
    slides: [{ id: 's1', title: 'Ethics Intro', bullets: ['Virtue Ethics'], notes: '' }],
    sheet: { name: 'Rubric', rows: [['Essay', '100']] },
    events: [
      {
        id: 'ev1',
        title: 'Midterm Review',
        date: '2026-03-10',
        startTime: '09:00',
        endTime: '10:00',
        category: 'study',
        location: 'Room 204',
        notes: 'Bring textbook',
        createdAt: 1,
      },
    ],
    guideText: 'Key study notes for PHIL 101.',
  });
  const pack = await inspectClassPackZip(packBytes);
  assert.equal(pack.courseName, 'PHIL 101');
  assert.equal(pack.instructor, 'Dr. Rivera');
  assert.equal(pack.fileNames.length, 5);
  assert.ok(pack.icsText);

  const importedEvents = importCalendarFromText(pack.icsText!);
  assert.equal(importedEvents.length, 1);
  assert.equal(importedEvents[0].title, 'Midterm Review');
  assert.equal(importedEvents[0].date, '2026-03-10');

  const importedTasks = importTasksFromText('Title,DueDate,Priority\nRead Ch 1,2026-03-12,high');
  assert.equal(importedTasks.length, 1);
  assert.equal(importedTasks[0].priority, 'high');
});

test('System Check diagnostic scans live counts, tested toggles, K-12/College/Trade brief & Wednesday trigger', async () => {
  clearTestedFeatureMap();
  const afterToggle = toggleFeatureTested('bible-tracker');
  assert.ok(afterToggle['bible-tracker'] > 0);

  const snap = collectSystemCheckSnapshot({
    store: {
      ...EMPTY_PDA_STORE,
      tasks: [
        {
          id: 't1',
          title: 'Study Romans',
          notes: '',
          dueDate: '2026-12-07',
          dueTime: '',
          priority: 'medium',
          completed: false,
          createdAt: 1,
        },
      ],
    },
    books: [],
    online: false,
  });

  assert.equal(snap.features.length, 19);
  assert.ok(snap.features.some(f => f.id === 'source-notebook-forge'));
  assert.equal(snap.capabilities.counts.activeTasks, 1);
  assert.ok(snap.capabilities.counts.memoryEntries >= 1);
  const bibleItem = snap.features.find(f => f.id === 'bible-tracker');
  assert.equal(bibleItem?.tested, true);

  assert.equal(APP_RELEASE_LABEL, 'Pocket PDA — Mark 1');
  const report = formatSystemCheckReport(snap.capabilities, snap.features);
  assert.match(report, /Pocket PDA — Mark 1 \(v1\.3\.0\)/);
  assert.match(report, /K-12 Students/);
  assert.match(report, /College Students & Professors/);
  assert.match(report, /Trade & Apprenticeship Learners/);
  assert.equal(LEARNER_POSITIONING.length, 3);

  const wedReply = await runWednesdayCommand('run system check', [], { lang: 'en' });
  assert.deepEqual(wedReply.action, { type: 'open-system-check' });

  const notebookWed = await runWednesdayCommand('make a slide deck from this chapter', [], { lang: 'en' });
  assert.deepEqual(notebookWed.action, { type: 'open-learning', subject: undefined, view: 'notebook' });

  assert.equal(
    WEDNESDAY_FULL_NAME,
    'Work-based Engine, Data Networking, Execution System, Disciplined, and Analysis Yielding'
  );
  assert.equal(WEDNESDAY_ACRONYM.map(item => item.letter).join(''), 'WEDNESDAY');
});

test('Source Notebook Mini-RAG retrieval, citations, covered check & .pptx/.docx/.pdf Document Forge', async () => {
  const sampleSources = [
    {
      book: { id: 'b1', title: 'Ethics & Peace', author: 'O. Lira', totalPages: 40, currentPage: 12 },
      pages: [
        { page: 12, text: 'Orthopraxy translates moral conviction into daily habits of justice and mercy.' },
        { page: 18, text: 'Photosynthesis occurs inside chloroplasts using light energy.' },
      ],
      highlights: [
        { page: 12, text: 'Daily habits embody orthopraxy.', note: 'Key exam definition' },
      ],
    },
  ];

  const passages = retrieveGroundedPassages('Explain orthopraxy and daily habits', sampleSources, [], 4);
  assert.ok(passages.length >= 1);
  assert.equal(passages[0].citation, '[Ethics & Peace, p. 12]');

  const uncovered = await runSourceNotebookQuery({
    query: 'Quantum superconductivity algorithms',
    sources: sampleSources,
    localOnly: true,
  });
  assert.equal(uncovered.covered, false);
  assert.match(uncovered.answer, /Not covered in the selected sources/);

  const grounded = await runSourceNotebookQuery({
    query: 'Explain orthopraxy',
    sources: sampleSources,
    localOnly: true,
    titleHint: 'Ethics Brief',
  });
  assert.equal(grounded.covered, true);
  assert.ok(grounded.sources.includes('[Ethics & Peace, p. 12]'));

  const segments = parseTextWithCitations('See [Ethics & Peace, p. 12] for the definition.');
  const citSeg = segments.find(s => s.type === 'citation');
  assert.equal(citSeg?.bookTitle, 'Ethics & Peace');
  assert.equal(citSeg?.page, 12);

  const dec = new TextDecoder();
  const docInput = buildDocumentFromPassages('Ethics Study Brief', grounded.answer, grounded.passages);

  const pptxBytes = await generateForgePptxBytes(docInput);
  const pptxEntries = await readZipArchive(pptxBytes);
  const slide2 = pptxEntries.find(e => e.name === 'ppt/slides/slide2.xml');
  assert.ok(slide2);
  assert.match(dec.decode(slide2.bytes), /Ethics &amp; Peace, p\. 12|Ethics/);

  const docxBytes = await generateForgeDocxBytes(docInput);
  const docxEntries = await readZipArchive(docxBytes);
  assert.ok(docxEntries.some(e => e.name === '[Content_Types].xml'));
  const wordDoc = docxEntries.find(e => e.name === 'word/document.xml');
  assert.ok(wordDoc);
  const wordXml = dec.decode(wordDoc.bytes);
  assert.match(wordXml, /Cited Sources/);
  assert.match(wordXml, /Orthopraxy/i);

  const longSection = Array.from({ length: 24 }, (_, idx) => `Point ${idx + 1}: Orthopraxy links conviction to service across daily life and study habits.`);
  const pdfBytes = generateForgePdfBytes({
    ...docInput,
    sections: [{ heading: 'Extended Section', bullets: longSection, citations: ['[Ethics & Peace, p. 12]'] }],
  });
  const pdfText = new TextDecoder('latin1').decode(pdfBytes);
  assert.match(pdfText, /^%PDF-1\.4/);
  assert.match(pdfText, /xref/);
  assert.match(pdfText, /Page 2 of 2/);
  assert.match(pdfText, /%%EOF\s*$/);
});
