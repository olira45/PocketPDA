import { existsSync as _existsSync } from 'node:fs';
import { CARTRIDGE_MANIFESTS, getMountainParitySummary, ROOM_MANIFESTS } from '../src/lib/app-registry';
import { isSoundFxSilencedByModality, setSoundFxModality } from '../src/lib/sound-fx';
import { DEFAULT_MODALITY_POLICIES } from '../src/lib/tinpet-bus';
import {
  computeDecagonSectorWeights,
  rescaleDeadzone,
  sampleControlProfile,
} from '../src/lib/engine-64bit';
import { loadWingScore, saveWingScore } from '../src/lib/arcade-scores';
import { computeFrameWidgetSummary, mergeFrameState } from '../src/lib/modular-frame';
import { ALL_LIVE_SYNC_SLOTS } from '../src/lib/live-sync';
import { buildDemoSafeOverlayStore, loadDemoSafeMode, saveDemoSafeMode } from '../src/lib/demo-safe';
import { buildNotesExportPayload, buildStudyPlanExportPayload } from '../src/lib/export-bridge';
import {
  WEDNESDAY_RABBIT_MESSAGE,
  buildWednesdayRabbitResponse,
  isDecoyTrapPath,
} from '../worker/wednesday-rabbit';
import { createFullArk, verifyFullArk } from '../scripts/ark-core.mjs';
import os from 'node:os';
import {
  clearSabbathEmergencyOverride,
  evaluateSabbathState,
  getMondayPreviewIso,
  grantSabbathEmergencyOverride,
  parseLocalIsoDate,
  saveSabbathPrefs,
  shiftDateOffSunday,
} from '../src/lib/sabbath';
import { generateMondaySaturdayStudyPlan } from '../src/lib/academic-db';
import {
  EVERYDAY_MOMENTS,
  HINDRANCE_PROFILES,
  PSYCHOLOGY_BRANCHES,
  PSYCHOLOGY_CARDS,
  addParkedThought,
  castHabitIdentityVote,
  getMountainClimbStats,
  loadParkedThoughts,
  recordStillnessSession,
  resolveParkedThought,
  searchPsychologyCards,
  upsertHabitRewire,
} from '../src/lib/psychology-core';
import { readFileSync as _readFileSync } from 'node:fs';
import {
  getLocalizedWwjdTeaching,
  getWwjdStudyNote,
  WWJD_TEACHINGS,
} from '../src/lib/wwjd-teachings';
import { getBibleCornerstoneText, getDailyVerse, getLocalizedLiturgyHour, getLocalizedSolarTemplate, lookupBiblePassage, normalizeMultilingualBibleRef } from '../src/lib/bible-prayer';
import { encodeDeskSyncCode, decodeDeskSyncCode, findMatchingShelfBookmark, loadShelfBookmarks } from '../src/lib/desk-sync';
import { buildFullSnapshot, restoreFullSnapshot } from '../src/lib/cloud-sync';
import {
  buildWednesdayHybridPromptBundle,
  classifyWednesdayIntent,
  enforceConciseReplyDiscipline,
} from '../src/lib/wednesday';
import { DEFAULT_FAVORITE_TEAMS, isSportsPrompt } from '../src/lib/favorite-teams';
import { computeCalibratedMeasurement } from '../src/lib/camera-measure';
import { runMonteCarloSimulation } from '../src/lib/monte-carlo';
import { createScrambledRackOrder, isSpoilerRackOrder, PLAYABLE_RACK_BANKS } from '../src/lib/wednesday-words';
import { BIBLE_SUITE_CORNERSTONE, PRAYER_TEMPLATES } from '../src/lib/bible-prayer';
import { shouldIgnoreKeyboardShortcut } from '../src/lib/keyboard-hub';
import { buildDocumentOfflineHtml, buildLearningHubOfflineHtml, buildFlashcardsOfflineHtml } from '../src/lib/offline-html-export';
import { getDeviceViewportClass } from '../src/lib/platform-bridge';
import { getSubjectForStage , extractSubjectTagsFromText, noteMatchesSubject } from '../src/lib/learning-hub';
import { getEducationStageMeta } from '../src/lib/pda-db';
import * as nodeFs from 'node:fs';
import * as nodePath from 'node:path';
import { createHash } from 'node:crypto';
import { getSubjectsForStage, SUBJECT_ORDER } from '../src/lib/learning-hub';
import { EDUCATION_STAGES } from '../src/lib/pda-db';
import { DEFAULT_OTA_ORIGIN, normalizeOtaOrigin } from '../src/lib/update-checker';
import { TORAH_613, getTorahMitzvahExplanation } from '../src/lib/torah-613';
import { WWJD_TEACHINGS, getWwjdStudyNote } from '../src/lib/wwjd-teachings';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import './mark2-guardrails.test';
import './palm-folio.test';
import {
  buildClassPackZip,
  calculateReadingPace,
  createFlashcard,
  exportFlashcardsCsv,
  formatCitation,
  importFlashcardsCsv,
  inspectClassPackZip,
  loadExamGoals,
  loadFlashcards,
  parseSyllabusText,
  reviewFlashcard,
  saveExamGoals,
  saveFlashcards,
  syllabusItemsToStoreRecords,
} from '../src/lib/academic-db';
import {
  BIBLE_BOOKS_66,
  BIBLE_CANONS,
  DIRECT_TO_GOD_PRAYERS,
  LITURGY_OF_THE_HOURS,
  getDailyVerse,
  getSequentialCanonBookmark,
  loadBibleProgress,
  loadLiturgyPrefs,
  saveBibleProgress,
  saveLiturgyPrefs,
} from '../src/lib/bible-prayer';
import {
  buildFullSnapshot,
  listRecoveryPoints,
  restoreFullSnapshot,
  restoreRecoveryPoint,
  saveDailyRecoveryPointIfNeeded,
} from '../src/lib/cloud-sync';
import { assignBookToSubject, loadSubjectBookMap } from '../src/lib/learning-hub';
import { buildIcsContent, importCalendarFromText, importTasksFromText } from '../src/lib/importers';
import { generateForgeDocxBytes, generateForgePdfBytes, generateForgePptxBytes } from '../src/lib/document-forge';
import { buildPptxBytes, buildXlsxBytes, parseDelimitedText } from '../src/lib/office-suite';
import { APP_RELEASE_LABEL, APP_VERSION, EMPTY_PDA_STORE, loadPdaStore, savePdaStore } from '../src/lib/pda-db';
import { generateQrMatrix, generateQrSvg } from '../src/lib/qr-code';
import {
  buildDocumentFromPassages,
  parseTextWithCitations,
  retrieveGroundedPassages,
  runSourceNotebookQuery,
} from '../src/lib/source-notebook';
import { GEMINI_MODELS, buildCrossAppContext, getWednesdayBrainState } from '../src/lib/study-helper';
import { scanPhotoImage } from '../src/lib/camera-measure';
import { generateForgeDocxBytes, generateForgePdfBytes, generateForgePptxBytes } from '../src/lib/document-forge';
import { compareSemver, formatUpdateBannerText, isNewerBuildAvailable } from '../src/lib/update-checker';
import { parseInlineEmphasis, stripMarkdownSyntax } from '../src/components/WednesdayRichText';
import { applyMemoryTemplate, describeActiveMemoryFocus } from '../src/lib/wednesday-memory';
import {
  EVERYDAY_ANALOGIES,
  FIVE_FOLD_FORMATION,
  discernConversationGear,
} from '../src/lib/wednesday-formation';
import {
  buildOfflineFlashcardCandidates,
  buildOfflineQuizQuestions,
  materializeSelectedFlashcards,
  summarizeOfflineText,
} from '../src/lib/wednesday-offline-nlp';
import {
  LEARNER_POSITIONING,
  clearTestedFeatureMap,
  collectSystemCheckSnapshot,
  formatSystemCheckReport,
  toggleFeatureTested,
} from '../src/lib/system-check';
import { normalizeForSpeech, pickWebVoice } from '../src/lib/voice-service';
import {
  WEDNESDAY_ACRONYM,
  WEDNESDAY_FULL_NAME,
  WEDNESDAY_IDENTITY_LINE,
  appendDeskTurn,
  clearDeskThread,
  executeWednesdayUndo,
  formatFullThreadForNote,
  getDeskThreadState,
  runWednesdayCommand,
} from '../src/lib/wednesday';
import { DEFAULT_WEATHER_LOCATION, saveCachedWeather } from '../src/lib/weather-service';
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
  assert.ok(snap.features.some(f => f.id === 'calculator'));
  assert.ok(snap.features.some(f => f.id === 'weather-radar'));
  assert.ok(snap.features.some(f => f.id === 'source-notebook-forge'));
  assert.equal(snap.capabilities.counts.activeTasks, 1);
  assert.ok(snap.capabilities.counts.memoryEntries >= 1);
  const bibleItem = snap.features.find(f => f.id === 'bible-tracker');
  assert.equal(bibleItem?.tested, true);

  assert.equal(APP_RELEASE_LABEL, 'Pocket PDA — Mark VI: Colossal');
  assert.equal(APP_VERSION, APP_VERSION);
  const report = formatSystemCheckReport(snap.capabilities, snap.features);
  assert.match(report, new RegExp(`Pocket PDA — Mark VI: Colossal \\(v${APP_VERSION.replace(/\./g, "\\.")}\\)`));
  assert.match(report, /K-12 Students/);
  assert.match(report, /College Students & Professors/);
  assert.match(report, /Trade & Apprenticeship Learners/);
  assert.equal(LEARNER_POSITIONING.length, 3);

  const wedReply = await runWednesdayCommand('run system check', { lang: 'en', books: [] });
  assert.deepEqual(wedReply.action, { type: 'open-system-check' });

  const notebookWed = await runWednesdayCommand('make a slide deck from this chapter', { lang: 'en', books: [] });
  assert.deepEqual(notebookWed.action, { type: 'open-learning', subject: undefined, view: 'notebook' });

  assert.equal(
    WEDNESDAY_FULL_NAME,
    'Working Everyday Data Network Engine System Designed And Yours'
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

test('Wednesday canonical W.E.D.N.E.S.D.A.Y. identity, speech normalizer, and 3-state brain banner', async () => {
  const queries = [
    'why are you called wednesday',
    'why is your name wednesday?',
    'why wednesday',
    'what does wednesday stand for',
    'what does w.e.d.n.e.s.d.a.y. stand for?',
  ];
  for (const q of queries) {
    const res = await runWednesdayCommand(q, { lang: 'en', books: [] });
    assert.ok(res.text.includes(WEDNESDAY_IDENTITY_LINE), `Missing canonical identity for "${q}"`);
    assert.equal(res.usedAi, false);
  }

  const spoken = normalizeForSpeech(
    '**W.E.D.N.E.S.D.A.Y.** reads Psalm 139:14 and 1 John 4:19 from [Ethics & Peace, p. 42] (v3.4) `note`.'
  );
  assert.ok(spoken.includes('Wednesday'), `Expected "Wednesday" in "${spoken}"`);
  assert.ok(!spoken.includes('W.E.D.N.E.S.D.A.Y.'), `Acronym periods leaked into speech: "${spoken}"`);
  assert.ok(spoken.includes('Psalm 139, verse 14'), `Expected Psalm normalization in "${spoken}"`);
  assert.ok(spoken.includes('First John chapter 4, verse 19'), `Expected 1 John normalization in "${spoken}"`);
  assert.ok(spoken.includes('from Ethics & Peace, page 42'), `Expected citation normalization in "${spoken}"`);
  assert.ok(spoken.includes('version 3 point 4'), `Expected version normalization in "${spoken}"`);
  assert.ok(!/[*#`_]/.test(spoken), `Markdown symbols leaked into speech: "${spoken}"`);
  assert.match(normalizeForSpeech('Romans 12:21 — Do not be overcome by evil.'), /Romans chapter 12, verse 21/);

  const iosPick = pickWebVoice('en-US', true, [
    { name: 'Samantha', lang: 'en-US' } as SpeechSynthesisVoice,
    { name: 'Aaron', lang: 'en-US' } as SpeechSynthesisVoice,
    { name: 'Daniel', lang: 'en-GB' } as SpeechSynthesisVoice,
  ]);
  assert.equal(iosPick?.name, 'Aaron');

  const chromeOsPick = pickWebVoice('en-US', true, [
    { name: 'Google US English', lang: 'en-US' } as SpeechSynthesisVoice,
    { name: 'Google UK English Male', lang: 'en-GB' } as SpeechSynthesisVoice,
  ]);
  assert.equal(chromeOsPick?.name, 'Google UK English Male');

  const androidWebPick = pickWebVoice('en-US', true, [
    { name: 'en-us-x-sfg-local', lang: 'en-US' } as SpeechSynthesisVoice,
    { name: 'en-us-x-iom-local', lang: 'en-US' } as SpeechSynthesisVoice,
  ]);
  assert.equal(androidWebPick?.name, 'en-us-x-iom-local');

  assert.equal(GEMINI_MODELS[0], 'gemini-3.8-flash');
  assert.ok(GEMINI_MODELS.includes('gemini-3.5-flash-lite'));
  assert.ok(GEMINI_MODELS.includes('gemini-3.1-flash-lite'));
  assert.ok(!GEMINI_MODELS.includes('gemini-2.0-flash' as never));
  assert.equal(getWednesdayBrainState(true, 'AIza123').label, 'STRICT LOCAL-ONLY MODE (ZERO NETWORK CALLS)');
  assert.equal(getWednesdayBrainState(false, '').label, 'ON-DEVICE LOCAL BRAIN (NO API KEY NEEDED — FULL VAULT ACTIVE)');
  assert.equal(getWednesdayBrainState(false, 'AQ.testKey', 'idle').label, 'LIVE GEMINI READY (ON-DEVICE + CLOUD KEY SAVED)');
  assert.equal(getWednesdayBrainState(false, 'AQ.testKey', 'connected').mode, 'hybrid-gemini');
  assert.match(getWednesdayBrainState(false, 'AQ.testKey', 'connected').label, /LIVE GEMINI CONNECTED/);
  assert.match(getWednesdayBrainState(false, 'AQ.testKey', 'quota-rest').label, /QUOTA REST/);

  const scopeStore = {
    tasks: [{ id: 't1', title: 'Calc HW', notes: '', priority: 'high' as const, completed: false, createdAt: 1 }],
    events: [{ id: 'e1', title: 'Chapel', date: '2099-01-01', startTime: '10:00', endTime: '11:00', category: 'study' as const, location: '', notes: '' }],
    notes: [{ id: 'n1', title: 'Sermon Note', body: 'Grace and truth', kind: 'note' as const, date: '2026-12-10', updatedAt: 1 }],
    reminders: [{ id: 'r1', title: 'Evening Prayer', triggerAt: Date.now() + 60000, repeat: 'daily' as const, enabled: true }],
    contacts: [{ id: 'c1', name: 'Dr. Rivera', org: 'CBU', roleTag: 'Advisor', email: '', phone: '', notes: '' }],
    sessions: [{ id: 's1', bookId: 'b1', bookTitle: 'Romans', date: '2026-12-10', minutes: 25, pagesRead: 10, notes: '' }],
  };
  const scopeBooks = [{ id: 'b1', title: 'Mere Christianity', author: 'C.S. Lewis', genre: 'Theology', totalPages: 200, currentPage: 50, addedAt: 1, fileName: 'mc.pdf', fileSize: 100 }];
  const allOn = buildCrossAppContext(scopeStore, scopeBooks as never, {
    books: true, tasks: true, events: true, notes: true, reminders: true, contacts: true, sessions: true,
  });
  for (const heading of ['BOOKS IN LIBRARY', 'RECENT STUDY SESSIONS', 'OPEN TASKS', 'UPCOMING CALENDAR', 'RECENT NOTES', 'ACTIVE REMINDERS', 'STUDY & PERSONAL CONTACTS']) {
    assert.ok(allOn.includes(heading), 'Expected scope heading ' + heading);
  }
  const allOff = buildCrossAppContext(scopeStore, scopeBooks as never, {
    books: false, tasks: false, events: false, notes: false, reminders: false, contacts: false, sessions: false,
  });
  assert.match(allOff, /No app sections selected/);
  const wedModalSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/StudyHelperModal.tsx'), 'utf8');
  assert.ok(wedModalSrc.includes("useEffect(() => () => { stopAllVoice(); }, [])"));
});

test('3-layer offline router eliminates question echoing, persists 20-turn Desk Thread, and supports Undo', async () => {
  const unknown = await runWednesdayCommand('quantum flux capacitor widgets', { lang: 'en', books: [] });
  assert.ok(!unknown.text.includes('so if you would like to think through'), 'Generic question echoing must not appear');
  assert.match(unknown.text, /nothing saved on your desk covers that topic yet/i);

  const layer1 = await runWednesdayCommand('what modules do you have', { lang: 'en', books: [] });
  assert.match(layer1.text, /19 integrated modules/i);

  const layer2Uncached = await runWednesdayCommand('what is the weather forecast today', { lang: 'en', books: [] });
  assert.match(layer2Uncached.text, /No weather forecast is cached on-device yet/i);
  assert.deepEqual(layer2Uncached.actionChips?.[0]?.actionType, { type: 'open-weather' });

  await saveCachedWeather({
    location: DEFAULT_WEATHER_LOCATION,
    syncedAt: Date.now(),
    current: {
      tempF: 44,
      feelsLikeF: 39,
      highF: 52,
      lowF: 35,
      humidityPct: 68,
      dewPointF: 34,
      pressureHpa: 1016,
      pressureInHg: 30,
      visibilityMeters: 16093.44,
      visibilityMiles: 10,
      windMph: 9,
      windGustsMph: 14,
      windDirectionDeg: 225,
      windCompass: 'SW',
      precipIn: 0.02,
      cloudCoverPct: 80,
      wmoCode: 3,
      conditionLabel: 'Overcast',
      skyKind: 'cloud',
      isDay: false,
      sunriseIso: '2026-12-08T07:05',
      sunsetIso: '2026-12-08T16:45',
    },
    airQuality: { usAqi: 38, aqiCategory: 'Good', pm25: 7.4, ozone: 28, uvIndex: 3 },
    pollen: {
      source: 'seasonal-index',
      badgeLabel: 'Weather-Adjusted Seasonal Index',
      rings: [
        { kind: 'grass', label: 'Grass', valueLabel: '18/100', score: 18, level: 'Low', source: 'seasonal-index' },
        { kind: 'tree', label: 'Tree', valueLabel: '22/100', score: 22, level: 'Low', source: 'seasonal-index' },
        { kind: 'weed', label: 'Weed', valueLabel: '14/100', score: 14, level: 'Low', source: 'seasonal-index' },
      ],
    },
    hourly: [],
    daily: [
      {
        dateIso: '2026-12-08',
        dayLabel: 'Tue',
        wmoCode: 3,
        conditionLabel: 'Overcast',
        skyKind: 'cloud',
        highF: 52,
        lowF: 35,
        sunriseIso: '2026-12-08T07:05',
        sunsetIso: '2026-12-08T16:45',
        uvMax: 3,
        precipSumIn: 0.05,
        precipProbMaxPct: 20,
        windMaxMph: 12,
      },
    ],
    alerts: [
      {
        id: 'alert-1',
        event: 'Frost Advisory',
        headline: 'Frost Advisory in effect overnight',
        severity: 'Moderate',
        urgency: 'Expected',
        areaDesc: 'Shelby County',
        instruction: 'Protect sensitive outdoor plants.',
        expires: '2026-12-08T14:00:00Z',
      },
    ],
  });

  const layer2Cached = await runWednesdayCommand('what is the weather forecast today', { lang: 'en', books: [] });
  assert.match(layer2Cached.text, /Parkway Village/i);
  assert.match(layer2Cached.text, /44°F/);
  assert.match(layer2Cached.text, /Frost Advisory/);
  assert.deepEqual(layer2Cached.actionChips?.[0]?.actionType, { type: 'open-weather' });

  const layer2External = await runWednesdayCommand('what is the traffic commute today', { lang: 'en', books: [] });
  assert.match(layer2External.text, /do not carry a live external traffic/i);

  const layer3 = await runWednesdayCommand('tell me about Entry #63 Art of Love', { lang: 'en', books: [] });
  assert.match(layer3.text, /Entry #63|Irrefutables|Art of Love/i);

  clearDeskThread();
  for (let i = 1; i <= 25; i++) {
    appendDeskTurn(`Question ${i}`, { text: `Answer ${i} full paragraph without truncation.`, usedAi: false });
  }
  const thread = getDeskThreadState();
  assert.equal(thread.messages.length, 40); // 20 rolling turns
  assert.equal(thread.messages[0].text, 'Question 6');
  const fullNote = formatFullThreadForNote(thread.messages);
  assert.match(fullNote, /Answer 25 full paragraph without truncation/);

  const added = await runWednesdayCommand('add task Finish Chapter 7', { lang: 'en', books: [] });
  assert.ok(added.undo, 'Task creation should include Undo payload');
  assert.equal(loadPdaStore().tasks.filter(t => t.title === 'Finish Chapter 7').length, 1);
  assert.equal(executeWednesdayUndo(added.undo!), true);
  assert.equal(loadPdaStore().tasks.filter(t => t.title === 'Finish Chapter 7').length, 0);
  clearDeskThread();
});

test('Home Bible card separates devotional metadata (Psalm 139:14) from canon bookmark and includes Direct-to-God prayers', () => {
  localStorage.clear();
  const psalmDay = getDailyVerse('2026-01-05'); // Arc 0 -> Psalm 139:14 (Wonder)
  assert.equal(psalmDay.reference, 'Psalm 139:14');
  assert.match(psalmDay.bookLocation, /Psalms.*OT.*Chapter 139 of 150/);
  assert.ok(!/Genesis/i.test(psalmDay.bookLocation), `Psalm 139:14 must never be labeled Genesis: ${psalmDay.bookLocation}`);
  assert.match(psalmDay.arcConnection, /Psalms context:.*Psalm 19:1.*Psalm 139:14/);
  assert.ok(!/1533/.test(psalmDay.arcConnection), `Must not use Genesis verse 1533 count: ${psalmDay.arcConnection}`);
  assert.ok(psalmDay.prayerOfTheDay.length > 20);
  assert.match(psalmDay.prayerOfTheDay, /Lord God|Jesus Christ/);

  const decDay = getDailyVerse('2026-12-07'); // Day 341 -> Romans 12:21 (Overcoming with Good)
  assert.equal(decDay.reference, 'Romans 12:21');
  assert.match(decDay.bookLocation, /Romans.*NT.*Chapter 12 of 16/);
  assert.ok(!/Genesis/i.test(decDay.bookLocation));

  const bookmark = getSequentialCanonBookmark();
  assert.match(bookmark.label, /Canon Bookmark: 0 \/ 31,102/);

  const defense = DIRECT_TO_GOD_PRAYERS.find(p => p.id === 'spiritual-defense');
  assert.ok(defense);
  assert.match(defense.prayerText, /Almighty God.*Jesus Christ/i);
  assert.ok(!/saint michael|archangel|pray for us/i.test(defense.prayerText));
  assert.equal(LITURGY_OF_THE_HOURS.length, 4);
});

test('Expanded FullPocketSnapshot v3 round-trips flashcards, exam goals, Learning Hub assignments, Bible progress, and liturgy prefs', async () => {
  localStorage.clear();
  const card = createFlashcard({ deck: 'PHIL 101', front: 'Orthopraxy', back: 'Faith lived daily [Ethics, p. 12]', sourceBookId: 'b1', page: 12 });
  saveFlashcards([card]);
  saveExamGoals([{ id: 'ex1', title: 'Midterm', course: 'PHIL 101', examDate: '2026-12-20', bookId: 'b1', completed: false, createdAt: 1 }]);
  assignBookToSubject('b1', 'philosophy');
  saveBibleProgress({ mode: 'sequential', canon: 'protestant', customTotalVerses: 31102, currentVerse: 450, completedVerses: 449 });
  saveLiturgyPrefs({ preferredHourId: 'vespers', includePrayerOfTheDayInHome: true });

  const snap = await buildFullSnapshot([]);
  assert.equal(snap.version, 3);
  assert.equal(snap.flashcards?.length, 1);
  assert.equal(snap.examGoals?.length, 1);
  assert.equal(snap.subjectBookMap?.b1, 'philosophy');
  assert.equal(snap.bibleProgress?.completedVerses, 449);
  assert.equal(snap.liturgyPrefs?.preferredHourId, 'vespers');

  localStorage.clear();
  const msg = await restoreFullSnapshot(JSON.stringify(snap), []);
  assert.match(msg, /flashcard/i);
  assert.equal(loadFlashcards()[0].front, 'Orthopraxy');
  assert.equal(loadExamGoals()[0].title, 'Midterm');
  assert.equal(loadSubjectBookMap().b1, 'philosophy');
  assert.equal(loadBibleProgress().completedVerses, 449);
  assert.equal(loadLiturgyPrefs().preferredHourId, 'vespers');
});

test('Mark II offline knowledge packs exist under 8 MB each with complete 66-book Bible, Academic Lexicon & 6 Primers', () => {
  const packsDir = path.resolve(process.cwd(), 'public', 'packs');
  const biblePath = path.join(packsDir, 'bible-full.json');
  const lexPath = path.join(packsDir, 'lexicon-academic.json');
  const primersPath = path.join(packsDir, 'learning-primers.json');

  for (const p of [biblePath, lexPath, primersPath]) {
    assert.ok(fs.existsSync(p), `Missing offline pack ${p}`);
    const stat = fs.statSync(p);
    assert.ok(stat.size < 8 * 1024 * 1024, `Pack ${p} exceeded 8 MB single-file safety cap: ${stat.size}`);
  }

  const bible = JSON.parse(fs.readFileSync(biblePath, 'utf8'));
  assert.equal(bible.bookCount, 66);
  assert.equal(bible.chapterCount, 1189);
  assert.equal(bible.verseCount, 31102);

  const lex = JSON.parse(fs.readFileSync(lexPath, 'utf8'));
  assert.ok(lex.entryCount >= 40000);
  assert.ok(lex.entries.some((e: { l: string }) => e.l === 'es'));
  assert.ok(lex.entries.some((e: { l: string }) => e.l === 'fr'));

  const primers = JSON.parse(fs.readFileSync(primersPath, 'utf8'));
  assert.equal(primers.subjectCount, 6);
  for (const id of ['math', 'english', 'history', 'science', 'philosophy', 'religion']) {
    assert.ok(primers.subjects[id], `Missing primer for subject ${id}`);
    assert.ok(primers.subjects[id].foundationalConcepts.length >= 3);
  }
});

test('Mark II Offline NLP engine summarizes cleanly, builds previewable flashcards & generates quizzes with zero API key', async () => {
  localStorage.clear();
  const samplePassage =
    'Orthopraxy is defined as rightly ordered action that turns moral belief into daily service. Therefore, faithful habits build sturdy character across ordinary weeks. In contrast, unexamined impulse weakens judgment when stress arrives. Consequently, steady discipline guards peace of mind.';

  const summary = summarizeOfflineText(samplePassage, 'Ethics Reader', '[Ethics Reader, p. 14]', 3);
  assert.match(summary, /Summary: Ethics Reader/);
  assert.match(summary, /Orthopraxy is defined as/);
  assert.match(summary, /Core Anchors:/);

  const drafts = buildOfflineFlashcardCandidates(samplePassage, 'Ethics Reader', 'b-ethics', 14, '[Ethics Reader, p. 14]', 4);
  assert.ok(drafts.length >= 2);
  assert.equal(drafts[0].selected, true);

  drafts[0].selected = false;
  const created = materializeSelectedFlashcards(drafts);
  assert.equal(created.length, drafts.length - 1);

  const quiz = buildOfflineQuizQuestions(samplePassage, 'Ethics Reader', 3);
  assert.match(quiz, /Self-Test Quiz/);
  assert.match(quiz, /Answer Check:/);

  const cmdFlashcards = await runWednesdayCommand('Make flashcards from this page', {
    lang: 'en',
    books: [],
    deskSnapshot: {
      activeView: 'reader',
      readerBook: {
        bookId: 'b-ethics',
        title: 'Ethics Reader',
        currentPage: 14,
        totalPages: 120,
        pageText: samplePassage,
        highlightsOnPage: [],
      },
      updatedAt: Date.now(),
    },
  });
  assert.ok(Array.isArray(cmdFlashcards.flashcardCandidates) && cmdFlashcards.flashcardCandidates.length >= 2);
  clearDeskThread();
});

test('Mark II Offline Mentor synthesizes busyness/time-for-God counsel with zero trailing question and dynamic Memory Bank focus', async () => {
  localStorage.clear();
  const store = {
    ...EMPTY_PDA_STORE,
    tasks: [
      {
        id: 't1',
        title: 'Finish CBU Seminar Paper',
        notes: '',
        dueDate: '2026-12-07',
        dueTime: '',
        priority: 'high' as const,
        completed: false,
        createdAt: 1,
      },
    ],
  };
  savePdaStore(store);

  const reply = await runWednesdayCommand('Ive been so busy lately I barely have time for God', {
    lang: 'en',
    books: [],
    store,
  });
  assert.equal(reply.usedAi, false);
  assert.match(reply.text, /Luke 5:16/);
  assert.match(reply.text, /Living Faith|orthopraxy/i);
  assert.match(reply.text, /Prayer of the Day|Liturgy/i);
  assert.ok(!reply.text.trim().endsWith('?'), `Reply must not end with an unsolicited question: ${reply.text.slice(-60)}`);
  assert.ok(reply.actionChips?.some(c => /Prayer Reminder/i.test(c.label)));

  const greeting = await runWednesdayCommand('Hello Wednesday', { lang: 'en', books: [], store });
  assert.ok(!greeting.text.trim().endsWith('?'), 'Greetings should close cleanly without trailing question');

  const seminarEntries = applyMemoryTemplate('college-seminar');
  assert.match(describeActiveMemoryFocus(seminarEntries), /College Seminar/);
  const blankEntries = applyMemoryTemplate('blank');
  assert.equal(blankEntries.filter(e => e.source === 'preloaded').length, 0);
  clearDeskThread();
});

test('Mark II markdown parser strips raw asterisks, .ics builder formats valid VALARM & 3-day recovery round-trips', async () => {
  localStorage.clear();
  const segments = parseInlineEmphasis('**Scripture Anchor:** Walk in *humility* and peace.');
  assert.deepEqual(
    segments.map(s => [s.type, s.value]),
    [
      ['bold', 'Scripture Anchor:'],
      ['text', ' Walk in '],
      ['italic', 'humility'],
      ['text', ' and peace.'],
    ]
  );
  assert.equal(stripMarkdownSyntax('**Bold** and *italic*'), 'Bold and italic');

  const ics = buildIcsContent({
    title: 'Liturgy: Compline',
    description: 'Night peace prayer',
    date: '2026-12-07',
    timeHHMM: '21:00',
    alarmMinutesBefore: 5,
    repeatDaily: true,
  });
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /RRULE:FREQ=DAILY/);
  assert.match(ics, /BEGIN:VALARM/);
  assert.match(ics, /TRIGGER:-PT5M/);

  savePdaStore({
    ...EMPTY_PDA_STORE,
    notes: [
      {
        id: 'n-recover',
        title: 'Recovery Check Note',
        body: 'Important philosophy lecture summary',
        kind: 'note',
        date: '2026-12-07',
        pinned: false,
        tags: ['philosophy'],
        createdAt: 1,
        updatedAt: 1,
      },
    ],
  });
  await saveDailyRecoveryPointIfNeeded([], '2026-12-07', true);
  const points = await listRecoveryPoints();
  assert.ok(points.some(p => p.dateIso === '2026-12-07'));
  localStorage.clear();
  const restoredMsg = await restoreRecoveryPoint('2026-12-07', []);
  assert.match(restoredMsg, /Restored PDA data/i);
  assert.equal(loadPdaStore().notes[0].title, 'Recovery Check Note');

  assert.equal(compareSemver('2.4.0', '2.3.1'), 1);
  assert.equal(isNewerBuildAvailable({ version: '2.4.1' }, '2.4.0', null), true);
  assert.equal(isNewerBuildAvailable({ version: '2.4.0', builtAt: '2026-12-07T19:30:00Z' }, '2.4.0', '2026-12-07T18:00:00Z'), true);
  assert.match(formatUpdateBannerText('2.4.0', 'Mark II'), /Pocket PDA — Mark II \(v2\.4\.0\)/);
});

test('Wednesday Formation v2.1.0 discerns 4 gears, teaches with everyday analogies, honors Direct-to-God posture, and answers formation & acronym cleanly', async () => {
  localStorage.clear();
  assert.equal(FIVE_FOLD_FORMATION.length, 5);
  assert.ok(EVERYDAY_ANALOGIES.length >= 30);

  // Context Discernment Router
  assert.equal(discernConversationGear('add task Finish Seminar Reading'), 'errand');
  assert.equal(discernConversationGear('Explain simply using an everyday analogy'), 'lesson');
  assert.equal(discernConversationGear('Stress-test virtue ethics and moral cost'), 'volley');
  assert.equal(discernConversationGear('Ive been so busy lately I barely have time for God'), 'pastoral_brother');

  // Offline Explain Simply / lesson turns include Lasallian scaffolding + everyday analogy + zero fake slang + zero trailing question
  const lessonReply = await runWednesdayCommand('Explain simply using an everyday analogy', {
    lang: 'en',
    books: [],
    deskSnapshot: {
      activeView: 'reader',
      readerBook: {
        bookId: 'b-phil',
        title: 'Living Faith Reader',
        currentPage: 22,
        totalPages: 180,
        pageText:
          'Orthopraxy translates moral belief into steady daily character habits. Sanctification resembles ongoing transformation rather than quick surface patching.',
        highlightsOnPage: [],
      },
      updatedAt: Date.now(),
    },
  });
  assert.equal(lessonReply.usedAi, false);
  assert.equal(lessonReply.gear, 'lesson');
  assert.match(lessonReply.text, /Plain Building Blocks|Core Idea/i);
  assert.match(lessonReply.text, /Everyday Analogy/i);
  assert.ok(!lessonReply.text.trim().endsWith('?'), 'Lesson reply must not end with trailing question mark');
  assert.ok(!/\b(old chap|cheerio|jolly good|blimey)\b/i.test(lessonReply.text), 'Must never use fake British caricature slang');
  assert.ok(!/\*/.test(stripMarkdownSyntax(lessonReply.text)), 'Stripped markdown leaves zero raw asterisks');

  // Offline philosophical / ethical volley includes Peace Studies cost & analogy, zero saint invocation, zero trailing question
  const volleyReply = await runWednesdayCommand('Unpack why efficiency without justice creates hidden moral cost', {
    lang: 'en',
    books: [],
  });
  assert.equal(volleyReply.gear, 'volley');
  assert.match(volleyReply.text, /Everyday Picture/i);
  assert.match(volleyReply.text, /Peace Studies Lens|Human & Moral Cost/i);
  assert.ok(!volleyReply.text.trim().endsWith('?'));
  assert.ok(!/\b(saint|st\.?)\s+john\s+baptist.*pray for us/i.test(volleyReply.text));

  // Background / Formation self-description AND canonical W.E.D.N.E.S.D.A.Y. acronym both pass cleanly
  const bgReply = await runWednesdayCommand('What is your background, training, and who influenced you?', {
    lang: 'en',
    books: [],
  });
  assert.match(bgReply.text, /Lived Servant Ministry/);
  assert.match(bgReply.text, /Peace Studies/);
  assert.match(bgReply.text, /John Baptist de La Salle/);
  assert.match(bgReply.text, /C\.S\. Lewis/);
  assert.match(bgReply.text, /never invoked in prayer/i);

  const acronymReply = await runWednesdayCommand('What does W.E.D.N.E.S.D.A.Y. stand for?', {
    lang: 'en',
    books: [],
  });
  assert.ok(acronymReply.text.includes(WEDNESDAY_IDENTITY_LINE));
  clearDeskThread();
});


test('Mark III+ Learning Hub 5-stage x 8-subject blueprints (including Music & Art) tailor topics & OER links cleanly per grade', () => {
  assert.equal(EDUCATION_STAGES.length, 5);
  assert.equal(SUBJECT_ORDER.length, 8);

  const stageSignatures = new Set<string>();
  for (const stage of EDUCATION_STAGES) {
    const centers = getSubjectsForStage(stage.id);
    assert.equal(centers.length, 8);
    stageSignatures.add(centers.map(c => c.topics.join('|')).join('||'));
    for (const c of centers) {
      assert.ok(c.topics.length >= 5, `${stage.id}/${c.id} must have >=5 topics`);
      assert.ok(c.resources.length >= 3, `${stage.id}/${c.id} must have >=3 OER links`);
      assert.ok(c.prompts.length >= 3, `${stage.id}/${c.id} must have >=3 Wednesday prompts`);
      for (const r of c.resources) {
        assert.match(r.url, /^https:\/\//);
      }
    }
  }
  assert.equal(stageSignatures.size, 5, 'All 5 Education Stages must have distinct curriculum topics');

  // Elementary K-5 guard: zero college calculus, stoichiometry, eigenvalues, or MIT OCW links
  const elem = getSubjectsForStage('elementary');
  const elemText = JSON.stringify(elem);
  assert.ok(!/calculus|stoichiometry|eigenvalue|mit openCourseWare|plato\.stanford/i.test(elemText), 'Elementary must never include college calculus/stoichiometry/MIT OCW');
  assert.match(elemText, /Pizza-Slice Fractions/);
  assert.match(elemText, /Thinking & Kindness/);
  assert.match(elemText, /Bible Stories & The Golden Rule/);
  assert.match(elemText, /PBS LearningMedia/);
  assert.match(elemText, /Storyline Online/);
  assert.equal(elem.every(c => !c.useCollegePrimer && c.offlineCards.length >= 4), true);

  // Undergrad & Post-Grad keep college/seminary depth
  const undergrad = getSubjectsForStage('undergraduate');
  assert.match(JSON.stringify(undergrad), /OpenStax/);
  assert.match(JSON.stringify(undergrad), /Stanford Encyclopedia of Philosophy/);
  assert.equal(undergrad.every(c => c.useCollegePrimer), true);
});

test('Mark III OTA manifest integrity, Torah 613 (248 Do + 365 Do Not), and WWJD Red-Letter teachings', () => {
  assert.equal(DEFAULT_OTA_ORIGIN, 'https://pocket-library.o-lira45.workers.dev');
  assert.equal(normalizeOtaOrigin('pocket-library.o-lira45.workers.dev/'), DEFAULT_OTA_ORIGIN);

  // Verify dist/ota-manifest.json generated by build & SHA-256 matches dist/index.html
  const manifestPath = nodePath.resolve('dist/ota-manifest.json');
  assert.ok(nodeFs.existsSync(manifestPath), 'dist/ota-manifest.json must exist after build');
  const manifest = JSON.parse(nodeFs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.version, APP_VERSION);
  assert.ok(typeof manifest.bundleHash === 'string' && manifest.bundleHash.length === 64);
  assert.ok(Array.isArray(manifest.files) && manifest.files.length >= 5);
  assert.ok(Array.isArray(manifest.packs) && manifest.packs.length >= 7);

  const idxEntry = manifest.files.find((f: { path: string }) => f.path === 'index.html');
  assert.ok(idxEntry, 'index.html must be in ota-manifest.json');
  const actualIdxSha = createHash('sha256').update(nodeFs.readFileSync(nodePath.resolve('dist/index.html'))).digest('hex');
  assert.equal(idxEntry.sha256, actualIdxSha, 'dist/index.html SHA-256 must match ota-manifest.json');

  // Verify Torah 613 exact counts & stage explanation
  assert.equal(TORAH_613.length, 613);
  assert.equal(TORAH_613.filter(m => m.polarity === 'positive').length, 248);
  assert.equal(TORAH_613.filter(m => m.polarity === 'negative').length, 365);
  assert.ok(getTorahMitzvahExplanation(TORAH_613[0], 'elementary').length > 20);

  // Verify WWJD teachings & stage note
  assert.ok(WWJD_TEACHINGS.length >= 15);
  assert.ok(getWwjdStudyNote(WWJD_TEACHINGS[0], 'elementary').length > 20);
});


test('Mark III.1 Holy Bible cornerstone and unmixed Liturgy of the Hours vs 5 Daily Solar Prayers', () => {
  assert.match(BIBLE_SUITE_CORNERSTONE, /one true God/i);
  assert.match(BIBLE_SUITE_CORNERSTONE, /Jesus Christ/i);
  assert.match(BIBLE_SUITE_CORNERSTONE, /Holy Spirit/i);

  // Liturgy of the Hours must be strictly Christian canonical hours with ZERO solar window labels mixed in
  assert.equal(LITURGY_OF_THE_HOURS.length, 4);
  for (const hour of LITURGY_OF_THE_HOURS) {
    assert.ok(hour.openingVersicle.length > 10);
    assert.ok(hour.appointedPsalmRef.length > 4);
    assert.ok(hour.appointedPsalmExcerpt.length > 15);
    assert.ok(hour.shortReadingRef.length > 4);
    assert.ok(hour.shortReadingText.length > 15);
    assert.ok(hour.prayerText.length > 20);
    const fullCard = JSON.stringify(hour);
    assert.ok(!/\b(fajr|dhuhr|asr|maghrib|isha)\b/i.test(fullCard), `Liturgy card ${hour.id} must not mix solar prayer labels`);
    assert.ok(!/pray for us|intercede for us|hail mary/i.test(fullCard), 'Direct-to-God posture required');
  }

  // 5 Daily Solar Prayers must have all 5 dedicated windows with stillness, Scripture & Direct-to-God devotion
  assert.equal(PRAYER_TEMPLATES.length, 5);
  assert.deepEqual(
    PRAYER_TEMPLATES.map(p => p.key),
    ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha']
  );
  for (const tpl of PRAYER_TEMPLATES) {
    assert.ok(tpl.preparationFocus.length > 15);
    assert.ok(tpl.scriptureReflection.length > 15);
    assert.match(tpl.christPrayer, /Jesus Christ/i);
    assert.ok(!/pray for us|intercede for us/i.test(tpl.christPrayer));
  }
});

test('Mark III.1 Portable Offline .HTML Study Packet, XSS escaping, Keyboard Hub & Viewport class', () => {
  const elemMath = getSubjectForStage('math', 'elementary');
  const html = buildLearningHubOfflineHtml({
    subject: elemMath,
    stageMeta: getEducationStageMeta('elementary'),
    notes: [
      {
        id: 'n1',
        title: 'Fractions </script><img src=x onerror=alert(1)>',
        body: '3/4 of a pizza <script>alert(2)</script>',
        kind: 'note',
        date: '2026-12-08',
        pinned: false,
        tags: ['math'],
        createdAt: 1,
        updatedAt: 1,
      },
    ],
  });
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /Pizza-Slice Fractions/);
  assert.ok(!/<script\s+src=/i.test(html), 'Offline packet must have zero external script CDNs');
  assert.ok(!/<link[^>]+https?:/i.test(html), 'Offline packet must have zero external stylesheet CDNs');
  assert.ok(!html.includes('<img src=x onerror=alert(1)>'), 'Raw HTML injection must be escaped');
  assert.ok(!html.includes('<script>alert(2)</script>'), 'Raw script injection must be escaped');

  const deckHtml = buildFlashcardsOfflineHtml({
    deckTitle: 'Bible & Ethics',
    stageLabel: 'Grades 9-12',
    cards: [{ deck: 'Ethics', front: 'Test </script> escape', back: 'Safe <tag> output' }],
  });
  assert.match(deckHtml, /^<!doctype html>/i);
  assert.ok(deckHtml.includes('\\u003c/script\\u003e'), 'Inline JSON must escape closing script tag safely');

  // Keyboard Hub safety checks
  assert.equal(shouldIgnoreKeyboardShortcut({ key: 'ArrowRight', ctrlKey: true }, null), true);
  assert.equal(shouldIgnoreKeyboardShortcut({ key: 'Space', metaKey: true }, null), true);
  assert.equal(shouldIgnoreKeyboardShortcut({ key: 'ArrowLeft' }, { tagName: 'INPUT' }), true);
  assert.equal(shouldIgnoreKeyboardShortcut({ key: ' ' }, { tagName: 'TEXTAREA' }), true);
  assert.equal(shouldIgnoreKeyboardShortcut({ key: '1' }, { tagName: 'SELECT' }), true);
  assert.equal(shouldIgnoreKeyboardShortcut({ key: 'ArrowRight' }, { tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(shouldIgnoreKeyboardShortcut({ key: 'ArrowRight' }, { tagName: 'BODY' }), false);

  // Device viewport classes
  assert.equal(getDeviceViewportClass(412), 'mobile');
  assert.equal(getDeviceViewportClass(820), 'tablet');
  assert.equal(getDeviceViewportClass(1280), 'laptop');
  assert.equal(getDeviceViewportClass(1600), 'wide-desktop');
});

test('Mark III.2 EN/ES/FR propagation: WWJD Matthew 5:23-24 RV1909/LSG1910 & unmixed prayer guardrails', () => {
  const mat5 = WWJD_TEACHINGS.find(t => t.id === 'anger-reconcile');
  assert.ok(mat5);
  const esMat5 = getLocalizedWwjdTeaching(mat5, 'es');
  const frMat5 = getLocalizedWwjdTeaching(mat5, 'fr');
  assert.match(esMat5.title, /Reconcíliate/i);
  assert.match(esMat5.quoteText || '', /vuelve primero en amistad con tu hermano.*RV1909/i);
  assert.match(frMat5.title, /Réconcilie/i);
  assert.match(frMat5.quoteText || '', /va d’abord te réconcilier avec ton frère.*LSG 1910/i);

  for (const item of WWJD_TEACHINGS) {
    for (const lang of ['en', 'es', 'fr'] as const) {
      const loc = getLocalizedWwjdTeaching(item, lang);
      assert.ok(loc.title.length > 3);
      assert.ok(loc.coreIdea.length > 8);
      assert.ok(getWwjdStudyNote(item, 'high_school', lang).length > 10);
    }
  }

  for (const lang of ['en', 'es', 'fr'] as const) {
    const stone = getBibleCornerstoneText(lang);
    assert.match(stone, /Jesucristo|Jésus-Christ|Jesus Christ/i);
    assert.ok(!/st\.\s*michael|saint\s+michael|pray to saints|intercede/i.test(stone));
    const lauds = getLocalizedLiturgyHour(LITURGY_OF_THE_HOURS[0], lang);
    assert.ok(!/fajr|dhuhr|asr|maghrib|isha/i.test(JSON.stringify(lauds)));
    const fajr = getLocalizedSolarTemplate(PRAYER_TEMPLATES[0], lang);
    assert.ok(fajr.christPrayer.length > 10);
  }
});

test('Mark III.2 Wednesday Intent Router: omits desk dump on standalone math/sports, concise truth-first & favorite teams', () => {
  assert.equal(classifyWednesdayIntent('What are the implied odds of -110?', 'what are the implied odds of 110'), 'standalone-math-prob');
  assert.equal(classifyWednesdayIntent('How do the Patriots look this season?', 'how do the patriots look this season'), 'sports');
  assert.equal(classifyWednesdayIntent('What tasks are on my desk today?', 'what tasks are on my desk today'), 'personal-desk-or-faith');

  assert.equal(isSportsPrompt('Will the Dallas Mavericks make the playoffs?'), true);
  assert.equal(isSportsPrompt('What is 25% of 80?'), false);
  assert.ok(DEFAULT_FAVORITE_TEAMS.includes('New England Patriots'));
  assert.ok(DEFAULT_FAVORITE_TEAMS.includes('Club América'));
  assert.ok(DEFAULT_FAVORITE_TEAMS.includes('Mexico National Team'));

  const mathBundle = buildWednesdayHybridPromptBundle({
    query: 'What is the house edge on -110 odds?',
    lang: 'en',
    gear: 'volley',
    educationStage: 'undergraduate',
    adviceMode: false,
    deskDigestSummary: 'SECRET DESK SUMMARY',
    deskBlock: 'SECRET DESK BLOCK',
    pdaContext: 'SECRET PDA CONTEXT',
    memFocus: 'SECRET MEM FOCUS',
    memBlock: 'SECRET MEM BLOCK',
    recentTurns: [],
  });
  assert.equal(mathBundle.includeDeskDump, false);
  assert.equal(mathBundle.includeTeams, false);
  assert.ok(!mathBundle.prompt.includes('SECRET DESK SUMMARY'));
  assert.ok(!mathBundle.prompt.includes('New England Patriots'));

  const sportsBundle = buildWednesdayHybridPromptBundle({
    query: 'Give me an honest breakdown of the Patriots offense.',
    lang: 'en',
    gear: 'volley',
    educationStage: 'undergraduate',
    adviceMode: false,
    deskDigestSummary: 'SECRET DESK SUMMARY',
    deskBlock: 'SECRET DESK BLOCK',
    pdaContext: 'SECRET PDA CONTEXT',
    memFocus: 'SECRET MEM FOCUS',
    memBlock: 'SECRET MEM BLOCK',
    recentTurns: [],
  });
  assert.equal(sportsBundle.includeDeskDump, false);
  assert.equal(sportsBundle.includeTeams, true);
  assert.ok(!sportsBundle.prompt.includes('SECRET PDA CONTEXT'));
  assert.ok(sportsBundle.prompt.includes('New England Patriots'));

  const sixSentences = 'One. Two. Three. Four. Five. Six.';
  const capped = enforceConciseReplyDiscipline(sixSentences, { intent: 'standalone-math-prob', deepDive: false });
  assert.ok(!capped.includes('Six.'));
});

test('Mark III.2 Camera Measure calibration math, Monte Carlo Sim Lab (1,000+ trials) & Word Rack anti-spoiler', () => {
  // 100 px reference = US Quarter (24.26 mm), 200 px target => exact 48.52 mm
  const qMeasure = computeCalibratedMeasurement({
    refA: { x: 0, y: 0 },
    refB: { x: 100, y: 0 },
    refLengthMm: 24.26,
    targetA: { x: 0, y: 50 },
    targetB: { x: 200, y: 50 },
    targetMode: 'circle',
  });
  assert.equal(qMeasure.diameterMm, 48.52);
  assert.equal(qMeasure.radiusMm, 24.26);
  assert.ok(qMeasure.toleranceBandMm >= 0.05);

  // 85.60 mm ID-1 Card reference
  const cardMeasure = computeCalibratedMeasurement({
    refA: { x: 0, y: 0 },
    refB: { x: 85.6, y: 0 },
    refLengthMm: 85.6,
    targetA: { x: 0, y: 0 },
    targetB: { x: 53.98, y: 0 },
    targetMode: 'line',
  });
  assert.equal(cardMeasure.lengthMm, 53.98);

  const fan = runMonteCarloSimulation({
    preset: 'fantasy',
    trials: 2000,
    teamAName: 'Team A',
    teamBName: 'Team B',
    teamASlots: [{ name: 'QB', floor: 15, proj: 24, ceil: 34 }],
    teamBSlots: [{ name: 'QB', floor: 12, proj: 18, ceil: 25 }],
    seed: 42,
  });
  assert.equal(fan.trials, 2000);
  assert.ok(fan.primaryPct > 55 && fan.primaryPct <= 100);
  assert.ok(fan.p10 <= fan.median && fan.median <= fan.p90);

  const chess = runMonteCarloSimulation({
    preset: 'chess',
    trials: 1500,
    lineLabel: 'Solid Positional',
    evalEdgePawns: 0.4,
    tacticalBlunderPct: 10,
    opponentPrecisionPct: 80,
    clockPressurePct: 15,
    seed: 7,
  });
  assert.equal(chess.trials, 1500);
  assert.ok(Math.abs(chess.primaryPct + (chess.secondaryPct || 0) + (chess.tertiaryPct || 0) - 100) <= 0.3);

  const tol = runMonteCarloSimulation({
    preset: 'tolerance',
    trials: 1500,
    nominalMm: qMeasure.diameterMm,
    toleranceMm: qMeasure.toleranceBandMm,
    minSpecMm: qMeasure.diameterMm - 2,
    maxSpecMm: qMeasure.diameterMm + 2,
    shape: 'circle',
    seed: 99,
  });
  assert.ok(tol.primaryPct > 90);

  for (const bank of PLAYABLE_RACK_BANKS) {
    const order = createScrambledRackOrder(bank);
    assert.equal(isSpoilerRackOrder(order, bank), false);
  }
});

test('Mark III.3 Night-Mode CSS surface-locked-ink, 66-book ES/FR Bible fluency & Carry-Anywhere Sync Code + Shelf Bookmarks', async () => {
  const css = _readFileSync('src/index.css', 'utf8');
  assert.ok(css.includes('@custom-variant dark'), 'Tailwind v4 dark variant must track .dark class');
  assert.ok(css.includes('.surface-locked-ink'), 'Surface-locked dark ink class must exist for parchment/wood surfaces');

  assert.equal(normalizeMultilingualBibleRef('Mateo 5:23-24'), 'Matthew 5:23-24');
  assert.equal(normalizeMultilingualBibleRef('Juan 3:16'), 'John 3:16');
  assert.equal(normalizeMultilingualBibleRef('Salmo 23'), 'Psalm 23');
  assert.equal(normalizeMultilingualBibleRef('Matthieu 5:23-24'), 'Matthew 5:23-24');
  assert.equal(normalizeMultilingualBibleRef('Psaume 23'), 'Psalm 23');

  const esDaily = getDailyVerse('2026-12-08', 'es');
  const frDaily = getDailyVerse('2026-12-08', 'fr');
  assert.match(esDaily.prayerOfTheDay, /Jesucristo/);
  assert.match(frDaily.prayerOfTheDay, /Jésus-Christ/);
  assert.ok(!/Lord God and Savior/.test(esDaily.prayerOfTheDay));

  const esMat = await lookupBiblePassage('Mateo 5:21-24', 'es');
  assert.equal(esMat.translation, 'Reina-Valera 1909');
  assert.match(esMat.text, /hermano/i);

  const frMat = await lookupBiblePassage('Matthieu 5:21-24', 'fr');
  assert.equal(frMat.translation, 'Louis Segond 1910');
  assert.match(frMat.text, /réconcilier/i);

  const snap = await buildFullSnapshot([
    {
      id: 'b-70',
      title: 'Mere Christianity',
      author: 'C.S. Lewis',
      genre: 'Theology',
      tags: ['apologetics'],
      pdf: new Blob(),
      cover: new Blob(),
      totalPages: 227,
      currentPage: 142,
      addedAt: 1000,
      lastReadAt: 2000,
    },
  ]);
  const code = await encodeDeskSyncCode(snap);
  assert.match(code, /^PPDA3[GR]\./);
  const decodedJson = await decodeDeskSyncCode(code);
  const msg = await restoreFullSnapshot(decodedJson, []);
  assert.match(msg, /1 book bookmark/);
  assert.equal(loadShelfBookmarks().length, 1);
  assert.equal(findMatchingShelfBookmark('Mere Christianity', 227)?.currentPage, 142);
});

test('Mark III.4 Unified Threads: zero-spoiler Brass Wheel, unified .HTML export, ES/FR offline Wednesday & action chips', async () => {
  const wheelSrc = _readFileSync('src/components/BrassDecoderWheel.tsx', 'utf8');
  assert.ok(!wheelSrc.includes('Lock In Decoded Phrase'), 'Brass Wheel must never hand out a 1-click full-phrase auto-fill');
  const parlorSrc = _readFileSync('src/components/WednesdayParlor.tsx', 'utf8');
  assert.ok(parlorSrc.includes('useState(0)'), 'Palm Folio wheelShift must start neutral at 0');

  const docHtml = buildDocumentOfflineHtml({
    eyebrow: 'Cipher Card',
    title: 'Test <script>alert(1)</script>',
    sections: [{ heading: 'Message', body: 'Safe', codeBlock: 'JXDU' }],
  });
  assert.match(docHtml, /^<!doctype html>/i);
  assert.ok(!docHtml.includes('<script>alert(1)</script>'));
  assert.ok(!/<script\s+src=/i.test(docHtml));

  const esOdds = await runWednesdayCommand('What are the implied odds of -110?', { lang: 'es' });
  assert.match(esOdds.text, /probabilidad implícita/i);
  assert.ok(Array.isArray(esOdds.actionChips) && esOdds.actionChips.length > 0);

  const frSports = await runWednesdayCommand('How do the Patriots look?', { lang: 'fr' });
  assert.match(frSports.text, /score sportif/i);
  assert.ok(Array.isArray(frSports.actionChips) && frSports.actionChips.length > 0);
});


test('Mark III.5 Stillness Studio: 11-branch Psychology Core, Imago-Dei-safe RAIN, Parked Thoughts, Habit Votes, Mountain Climb & Wednesday routing', async () => {
  assert.equal(EVERYDAY_MOMENTS.length, 4);
  assert.equal(PSYCHOLOGY_BRANCHES.length, 11);
  assert.equal(HINDRANCE_PROFILES.length, 5);
  assert.ok(PSYCHOLOGY_CARDS.length >= 20);

  // Imago Dei boundary check on R.A.I.N. Step 4
  for (const h of HINDRANCE_PROFILES) {
    assert.ok(!/i am not the body/i.test(h.rainStep4Safe.en), 'Step 4 must preserve Imago Dei body-soul dignity');
  }

  // Parked thoughts round-trip
  localStorage.removeItem('pocket-library-parked-thoughts-v1');
  const pt = addParkedThought('Email advisor Friday', 'reader');
  assert.ok(pt);
  assert.equal(loadParkedThoughts().length, 1);
  assert.equal(resolveParkedThought(pt!.id, 'tasked')[0].status, 'tasked');
  assert.equal(resolveParkedThought(pt!.id, 'released').length, 0);

  // Atomic Habits rewriter & identity votes
  localStorage.removeItem('pocket-library-habits-v1');
  const created = upsertHabitRewire({
    mode: 'build',
    title: 'Morning 2-Min Reading',
    cue: 'After coffee',
    craving: 'Focus',
    response: 'Read 2 pages',
    reward: 'Calm clarity',
    implementationIntention: 'After coffee, I will read 2 pages.',
    identityVoteLabel: 'Steady scholar',
  });
  assert.equal(created.length, 1);
  const voted = castHabitIdentityVote(created[0].id);
  assert.equal(voted[0].votes, 1);

  // Mountain climb bonus on hard/rainy days
  localStorage.removeItem('pocket-library-stillness-log-v1');
  recordStillnessSession({ durationSec: 300, mode: 'meditate', somaticTags: [], wasHardClimb: true });
  recordStillnessSession({ durationSec: 180, mode: 'reflect', somaticTags: ['Found clarity'], wasHardClimb: false });
  const climb = getMountainClimbStats();
  assert.equal(climb.totalSessions, 2);
  assert.equal(climb.hardClimbs, 1);
  assert.equal(climb.elevationMeters, 250);

  // Search & Wednesday Psychology Coach routing
  assert.ok(searchPsychologyCards('extinction burst', 3).length >= 1);
  const wedHabit = await runWednesdayCommand('How do I handle an extinction burst in Atomic Habits?');
  assert.match(wedHabit.text, /Extinction Burst/i);
  assert.equal(wedHabit.actionChips?.[0]?.actionType.type, 'open-stillness');

  const wedOpen = await runWednesdayCommand('Open Stillness Studio');
  assert.equal(wedOpen.action?.type, 'open-stillness');
});

import { test as testMark351 } from 'node:test';
import assertMark351 from 'node:assert/strict';
import { readFileSync as readFileSync351 } from 'node:fs';
import {
  applyHorizonCaptureToStore,
  buildTodayBriefing,
  buildTomorrowReminderFromTask,
} from '../src/lib/schedule-unified';
import type { PdaStore } from '../src/lib/pda-db';

testMark351('Mark III.5.1 Phase 1: Today smart pairing, Tomorrow rollover, 3-Way Horizon routing & Night Mode ink lock', () => {
  const todayIso = '2026-12-09';
  const emptyStore: PdaStore = {
    tasks: [],
    events: [],
    notes: [],
    reminders: [],
    contacts: [],
    sessions: [],
  };

  // 1. 3-Way Horizon routing creates exact Task / Tomorrow Reminder / Future Calendar Event
  const r1 = applyHorizonCaptureToStore(emptyStore, { horizon: 'today-task', title: 'Chemistry Lab' }, todayIso);
  assertMark351.equal(r1.nextStore.tasks.length, 1);
  assertMark351.equal(r1.nextStore.tasks[0].dueDate, todayIso);

  const r2 = applyHorizonCaptureToStore(r1.nextStore, { horizon: 'tomorrow-reminder', title: 'Email professor' }, todayIso);
  assertMark351.equal(r2.nextStore.reminders.length, 1);
  assertMark351.equal(r2.nextStore.reminders[0].dueTime, '09:00');

  const r3 = applyHorizonCaptureToStore(
    r2.nextStore,
    { horizon: 'calendar-date', title: 'Physics Exam', dateIso: '2026-12-12', timeHHMM: '14:00' },
    todayIso
  );
  assertMark351.equal(r3.nextStore.events.length, 1);
  assertMark351.equal(r3.nextStore.events[0].date, '2026-12-12');

  // 2. Smart pairing folds exact match onto event and nests related follow-up beneath event
  const storeWithTodayEvent: PdaStore = {
    ...emptyStore,
    events: [
      {
        id: 'ev-1',
        title: 'Chemistry Lab',
        date: todayIso,
        startTime: '10:00',
        endTime: '11:30',
        category: 'study',
        location: 'Hall 204',
        notes: '',
        createdAt: 1,
      },
    ],
    tasks: [
      {
        id: 't-exact',
        title: 'Chemistry Lab',
        notes: '',
        dueDate: todayIso,
        dueTime: '',
        priority: 'medium',
        completed: false,
        createdAt: 1,
      },
      {
        id: 't-related',
        title: 'Print Chemistry Lab safety sheet',
        notes: '',
        dueDate: todayIso,
        dueTime: '',
        priority: 'medium',
        completed: false,
        createdAt: 2,
      },
      {
        id: 't-standalone',
        title: 'Buy groceries',
        notes: '',
        dueDate: todayIso,
        dueTime: '',
        priority: 'low',
        completed: false,
        createdAt: 3,
      },
    ],
  };

  const briefing = buildTodayBriefing(storeWithTodayEvent, todayIso);
  assertMark351.equal(briefing.pairedEvents.length, 1);
  assertMark351.equal(briefing.pairedEvents[0].foldedTask?.id, 't-exact');
  assertMark351.equal(briefing.pairedEvents[0].linkedTasks.length, 1);
  assertMark351.equal(briefing.pairedEvents[0].linkedTasks[0].id, 't-related');
  assertMark351.equal(briefing.standaloneTasks.length, 1);
  assertMark351.equal(briefing.standaloneTasks[0].id, 't-standalone');

  // 3. Rollover converts unfinished Same-Day Task into Tomorrow Reminder
  const rolled = buildTomorrowReminderFromTask(storeWithTodayEvent.tasks[2], todayIso);
  assertMark351.equal(rolled.title, 'Buy groceries');
  assertMark351.equal(rolled.dueTime, '09:00');
  assertMark351.equal(rolled.layer, 'reminder');

  // 4. Night Mode surface-locked-ink beats html.dark specificity & Home Screen layout checks
  const css = readFileSync351('src/index.css', 'utf8');
  assertMark351.ok(css.includes('html.dark .surface-locked-ink .text-\\[\\#263e37\\]'));
  const pdaSrc = readFileSync351('src/pages/Pda.tsx', 'utf8');
  assertMark351.ok(pdaSrc.includes('data-testid="card-unified-today"'));
  assertMark351.ok(!pdaSrc.includes("placeholder={t('quickAddTask')}"));
  assertMark351.ok(!pdaSrc.includes("{t('continueReading')}"));
});

import { test as testMark360 } from 'node:test';
import assertMark360 from 'node:assert/strict';
import { readFileSync as readFileSync360 } from 'node:fs';
import {
  decryptJsonPayload,
  deriveSyncCrypto,
  encryptJsonPayload,
  generateLiveSyncKey,
  mergeBibleProgressState,
  mergeDeskThreads,
  mergeShelfBookmarkLists,
  mergeTimestampedItems,
  normalizeLiveSyncKey,
} from '../src/lib/live-sync';

testMark360('Mark III.6 Phase 2: Zero-Knowledge AES-256-GCM Live Sync, Sleeping Laptop Protection & Tombstones', async () => {
  // 1. Key generation, normalization, one-way Vault ID & AES-256-GCM zero-knowledge encryption
  const keyA = generateLiveSyncKey();
  const keyB = generateLiveSyncKey();
  assertMark360.ok(keyA.startsWith('PPDA-'));
  assertMark360.equal(normalizeLiveSyncKey(keyA.toLowerCase().replace(/-/g, '')), keyA);

  const cryptoA = await deriveSyncCrypto(keyA);
  const cryptoB = await deriveSyncCrypto(keyB);
  assertMark360.equal(cryptoA.vaultId.length, 48);
  assertMark360.notEqual(cryptoA.vaultId, cryptoB.vaultId);

  const secretPrayer = { title: 'Morning Prayer to Jesus', body: 'Private heart journal entry' };
  const ciphertext = await encryptJsonPayload(secretPrayer, cryptoA.aesKey);
  assertMark360.ok(ciphertext.startsWith('v1.'));
  assertMark360.ok(!ciphertext.includes('Morning Prayer'));
  assertMark360.ok(!ciphertext.includes('Private heart'));

  const decrypted = await decryptJsonPayload<typeof secretPrayer>(ciphertext, cryptoA.aesKey);
  assertMark360.deepEqual(decrypted, secretPrayer);

  await assertMark360.rejects(() => decryptJsonPayload(ciphertext, cryptoB.aesKey));

  // 2. Sleeping Laptop Protection: older Pixelbook tab NEVER overwrites newer Pixel edits
  const laptopTasks = [
    { id: 't1', title: 'Old draft title', createdAt: 1000, updatedAt: 2000 },
    { id: 't2', title: 'Deleted on Pixel later', createdAt: 1000, updatedAt: 2000 },
  ];
  const pixelTasks = [
    { id: 't1', title: 'Updated on Pixel before battery died', createdAt: 1000, updatedAt: 9000 },
    { id: 't3', title: 'New reminder from class', createdAt: 8500, updatedAt: 8500 },
  ];
  const pixelTombstones = { t2: 7500 };

  const merged = mergeTimestampedItems(laptopTasks, pixelTasks, {}, pixelTombstones, 10000);
  assertMark360.equal(merged.changedLocal, true);
  assertMark360.equal(merged.items.length, 2);
  assertMark360.equal(merged.items.find(t => t.id === 't1')?.title, 'Updated on Pixel before battery died');
  assertMark360.equal(merged.items.find(t => t.id === 't2'), undefined);
  assertMark360.equal(merged.items.find(t => t.id === 't3')?.title, 'New reminder from class');

  // 3. Wednesday live conversation thread merges chronologically across devices
  const thMerged = mergeDeskThreads(
    {
      messages: [{ id: 'm1', role: 'user', text: 'Hi Wednesday', createdAt: 1000 }],
      lastActiveTopic: 'Old',
      lastReferencedSource: '',
      testMyGraspPending: false,
      updatedAt: 1000,
    },
    {
      messages: [
        { id: 'm1', role: 'user', text: 'Hi Wednesday', createdAt: 1000 },
        { id: 'm2', role: 'wednesday', text: 'Grace and peace—ready for class.', createdAt: 2000 },
      ],
      lastActiveTopic: 'Physics',
      lastReferencedSource: 'Ch 4',
      testMyGraspPending: false,
      updatedAt: 2000,
    }
  );
  assertMark360.equal(thMerged.merged.messages.length, 2);
  assertMark360.equal(thMerged.merged.lastActiveTopic, 'Physics');

  // 4. Smart Weight Split: book reading page numbers advance monotonically without PDFs
  const bm = mergeShelfBookmarkLists(
    [{ title: 'Physics 101', author: 'Halliday', genre: 'Science', totalPages: 400, currentPage: 42, lastReadAt: 2000 }],
    [{ title: 'Physics 101', author: 'Halliday', genre: 'Science', totalPages: 400, currentPage: 87, lastReadAt: 9000 }]
  );
  assertMark360.equal(bm.merged[0].currentPage, 87);

  // 5. Bible progress never moves backward
  const bp = mergeBibleProgressState(
    { mode: 'sequential', canon: 'protestant_66', customTotalVerses: 31102, currentVerse: 100, completedVerses: 100 },
    { mode: 'sequential', canon: 'protestant_66', customTotalVerses: 31102, currentVerse: 240, completedVerses: 240 }
  );
  assertMark360.equal(bp.merged.completedVerses, 240);
  assertMark360.equal(bp.merged.currentVerse, 240);

  // 6. Cloudflare Worker & Free SQLite Durable Object config present
  const wrangler = readFileSync360('wrangler.jsonc', 'utf8');
  assertMark360.ok(wrangler.includes('PocketSyncVault'));
  assertMark360.ok(wrangler.includes('new_sqlite_classes'));
  assertMark360.ok(wrangler.includes('/api/sync/*'));
});


test('Batch 1 Quick Note remodel & Home Live Sync status badge guardrails', () => {
  const pdaSrc = _readFileSync('src/pages/Pda.tsx', 'utf8');
  assert.ok(pdaSrc.includes('const [showInkPad, setShowInkPad] = useState(false);'), 'InkPad must start collapsed by default');
  assert.ok(pdaSrc.includes('data-testid="quick-note-capture-bar"'), '4-button Quick Note capture bar must exist');
  assert.ok(pdaSrc.includes('Snap &amp; Scan Notes'), 'Snap & Scan Notes must sit in the top capture bar');
  assert.ok(pdaSrc.includes('data-testid="quick-note-more-tools-toggle"'), 'Rare bottom tools must fold into More Tools drawer');
  assert.ok(pdaSrc.includes('subscribeLiveSyncStatus(setLiveSyncStatus)'), 'Home screen must subscribe to Live Sync status');
  assert.ok(pdaSrc.includes('data-testid="home-sync-status-badge"'), 'Home top-right sync badge must have testid');
  assert.ok(pdaSrc.includes('Live Synced'), 'Home sync badge must show Live Synced when active');

  const scanSrc = _readFileSync('src/components/PhotoScanSheet.tsx', 'utf8');
  assert.ok(scanSrc.includes('downscaleImageFileToJpeg(file, 960)'), 'PhotoScanSheet must shrink photos cleanly to 960px');
});


test('Batch 2 Real Sunday Sabbath Hours, Emergency Override & Monday-Saturday 6-Day Syllabus Pacing', () => {
  localStorage.clear();

  // 1. Sunday rest window 8-8, 9-9, 10-10 activates on Sunday inside window and stays off on weekdays
  const sunday10am = new Date(2026, 11, 13, 10, 30, 0); // Sun Dec 13, 2026 10:30 AM
  const sunday830am = new Date(2026, 11, 13, 8, 30, 0); // Sun Dec 13, 2026 8:30 AM
  const monday10am = new Date(2026, 11, 14, 10, 30, 0); // Mon Dec 14, 2026 10:30 AM

  saveSabbathPrefs({ windowId: '9-9', overrideDateIso: null });
  assert.equal(evaluateSabbathState(sunday10am, false).sabbathActive, true);
  assert.equal(evaluateSabbathState(sunday830am, false).sabbathActive, false);
  assert.equal(evaluateSabbathState(monday10am, false).sabbathActive, false);

  saveSabbathPrefs({ windowId: '8-8', overrideDateIso: null });
  assert.equal(evaluateSabbathState(sunday830am, false).sabbathActive, true);

  // 2. 1-Tap Emergency Deadline Override unlocks today without breaking Monday
  grantSabbathEmergencyOverride(sunday10am);
  assert.equal(evaluateSabbathState(sunday10am).sabbathActive, false);
  assert.equal(evaluateSabbathState(sunday10am).overriddenToday, true);
  clearSabbathEmergencyOverride(sunday10am);
  assert.equal(evaluateSabbathState(sunday10am).sabbathActive, true);

  // 3. Monday preview helper maps Sunday -> Monday
  assert.equal(getMondayPreviewIso('2026-12-13'), '2026-12-14');

  // 4. 6-Day Mon-Sat Syllabus Pacing moves Sunday deadlines to Saturday & Sunday readings to Monday
  const dueShift = shiftDateOffSunday('2026-12-13', 'Problem Set 4 Due');
  assert.equal(dueShift.shiftedFromSunday, true);
  assert.equal(dueShift.date, '2026-12-12'); // Saturday before

  const readShift = shiftDateOffSunday('2026-12-13', 'Chapter 6 Reading');
  assert.equal(readShift.shiftedFromSunday, true);
  assert.equal(readShift.date, '2026-12-14'); // Monday after

  const imported = syllabusItemsToStoreRecords(
    [
      { id: 's1', kind: 'task', title: 'Essay 2 Due', date: '2026-12-13', time: '23:59', notes: '', selected: true },
      { id: 's2', kind: 'task', title: 'Read Plato Ch. 3', date: '2026-12-13', time: '09:00', notes: '', selected: true },
    ],
    { protectSundayRest: true }
  );
  assert.equal(imported.shiftedCount, 2);
  assert.equal(imported.tasks[0].dueDate, '2026-12-12');
  assert.equal(imported.tasks[1].dueDate, '2026-12-14');

  // 5. Mon-Sat Study Block generator NEVER schedules a single block on Sunday
  const studyPlan = generateMondaySaturdayStudyPlan(
    [
      { id: 'e1', kind: 'event', title: 'Philosophy Midterm', date: '2026-12-16', time: '10:00', notes: '', selected: true },
      { id: 't1', kind: 'task', title: 'Final Paper Due', date: '2026-12-14', time: '17:00', notes: '', selected: true },
    ],
    '2026-12-10'
  );
  assert.ok(studyPlan.length >= 4);
  for (const tsk of studyPlan) {
    const d = parseLocalIsoDate(tsk.dueDate);
    assert.ok(d && d.getDay() !== 0, `Study block must never land on Sunday: ${tsk.dueDate}`);
  }

  // 6. UI curtain & toggle guardrails present
  const acadSrc = _readFileSync('src/components/AcademicStudioModal.tsx', 'utf8');
  assert.ok(acadSrc.includes('SabbathRestCurtain'));
  assert.ok(acadSrc.includes('toggle-syllabus-mon-sat'));
});


test('Batch 3 Cyber Judo Wednesday Rabbit Server Traps & Full-Code USB-C Ark Verification', async () => {
  // 1. Wrangler run_worker_first covers all 6 decoy routes
  const wrangler = _readFileSync('wrangler.jsonc', 'utf8');
  for (const route of ['/admin', '/wp-admin', '/.env', '/vault-keys', '/master-keys', '/config.json']) {
    assert.ok(wrangler.includes(route), `wrangler.jsonc must route ${route} through worker first`);
    assert.equal(isDecoyTrapPath(route), true, `isDecoyTrapPath must match ${route}`);
  }
  assert.equal(isDecoyTrapPath('/.env.production'), true);
  assert.equal(isDecoyTrapPath('/admin/login'), true);
  assert.equal(isDecoyTrapPath('/'), false);
  assert.equal(isDecoyTrapPath('/api/sync/ping'), false);

  // 2. Worker decoy response serves 403 Wednesday Rabbit Sentinel + client-side math maze
  const resp = buildWednesdayRabbitResponse('/wp-admin');
  assert.equal(resp.status, 403);
  assert.equal(resp.headers.get('X-Wednesday-Sentinel'), 'cyber-judo-rabbit');
  const html = await resp.text();
  assert.ok(html.includes(WEDNESDAY_RABBIT_MESSAGE));
  assert.ok(html.includes('wednesdayDecoyHallway'));
  assert.ok(html.includes('Wednesday Cartoon Sentinel Rabbit'));

  // 3. Full-Code USB-C Ark packs source, offline Bible/lexicon vaults, git bundle, live build & detects tampering
  const tmpDest = fs.mkdtempSync(path.join(os.tmpdir(), 'pocket-ark-test-'));
  try {
    const ark = createFullArk({
      rootDir: process.cwd(),
      destBaseDir: tmpDest,
      skipBuild: true,
      dateTag: '2026-12-10',
    });
    assert.ok(fs.existsSync(path.join(ark.arkDir, 'source', 'src', 'lib', 'wednesday.ts')));
    assert.ok(fs.existsSync(path.join(ark.arkDir, 'offline-vaults', 'bible-full.json')));
    assert.ok(fs.existsSync(path.join(ark.arkDir, 'offline-vaults', 'lexicon-academic.json')));
    assert.ok(fs.existsSync(path.join(ark.arkDir, 'offline-vaults', 'learning-primers.json')));
    assert.ok(fs.existsSync(path.join(ark.arkDir, 'git-bundle', 'pocket-library-full-history.bundle')));
    assert.ok(fs.existsSync(path.join(ark.arkDir, 'live-build', 'index.html')));
    assert.ok(ark.manifestSha256.length === 64);

    const verifiedClean = verifyFullArk(ark.arkDir);
    assert.equal(verifiedClean.valid, true);
    assert.ok(verifiedClean.checked > 20);

    // Tamper 1 file and confirm SHA-256 seal catches it immediately
    const targetFile = path.join(ark.arkDir, 'source', 'package.json');
    fs.appendFileSync(targetFile, '\n');
    const verifiedTampered = verifyFullArk(ark.arkDir);
    assert.equal(verifiedTampered.valid, false);
    assert.ok(verifiedTampered.errors.some(e => e.includes('Tampered or corrupted file')));
  } finally {
    fs.rmSync(tmpDest, { recursive: true, force: true });
  }
});


test('Batch 4 Tester Feedback Dropbox, Gemini/Drive Export Bridge, Demo-Safe Mode & Refresh Button', () => {
  localStorage.clear();

  // 1. Worker & Wrangler route /api/feedback cleanly
  const wrangler = _readFileSync('wrangler.jsonc', 'utf8');
  assert.ok(wrangler.includes('/api/feedback'));
  const workerSrc = _readFileSync('worker/index.ts', 'utf8');
  assert.ok(workerSrc.includes('feedback_inbox'));
  assert.ok(workerSrc.includes("url.pathname === '/api/feedback'"));

  // 2. Demo-Safe CBU overlay hides personal store without mutating real localStorage
  savePdaStore({
    ...EMPTY_PDA_STORE,
    notes: [{ id: 'real-1', title: 'Private Journal', body: 'Personal secret', kind: 'journal', date: '2026-12-10', pinned: false, tags: [], createdAt: 1, updatedAt: 1 }],
  });
  saveDemoSafeMode(true);
  assert.equal(loadDemoSafeMode(), true);
  const demo = buildDemoSafeOverlayStore('2026-12-10');
  assert.ok(demo.notes.some(n => /Lasallian|CBU|Campus/i.test(n.title + n.body)));
  assert.ok(!demo.notes.some(n => n.title === 'Private Journal'));
  assert.equal(loadPdaStore().notes[0].title, 'Private Journal');

  // 3. 2-Tap Export for Gemini / Drive generates .md, .txt, .csv cleanly
  const md = buildNotesExportPayload(demo.notes, 'md', '2026-12-10');
  const txt = buildNotesExportPayload(demo.notes, 'txt', '2026-12-10');
  const csv = buildNotesExportPayload(demo.notes, 'csv', '2026-12-10');
  assert.match(md.filename || '', /.md$/);
  assert.match(txt.filename || '', /.txt$/);
  assert.match(csv.filename || '', /.csv$/);
  assert.ok((md.text || '').includes('## '));
  assert.ok((csv.text || '').includes('Title,Kind,Date,Tags,Body'));

  const studyCsv = buildStudyPlanExportPayload({
    syllabusItems: [{ id: '1', kind: 'task', title: 'Essay 1', date: '2026-12-12', time: '09:00', notes: '', selected: true }],
    cards: [{ id: 'c1', deck: 'PHIL', front: 'Eudaimonia', back: 'Human flourishing', repetitions: 0, intervalDays: 0, easeFactor: 2.5, dueAt: 0, createdAt: 1 }],
    examGoals: [],
    format: 'csv',
    dateIso: '2026-12-10',
  });
  assert.match(studyCsv.text || '', /Eudaimonia/);

  // 4. UI guardrails: Feedback button, olira@cbu.edu, Refresh App Update (Keep My Data) & Export buttons exist
  const fbSrc = _readFileSync('src/components/FeedbackModal.tsx', 'utf8');
  assert.ok(fbSrc.includes('olira@cbu.edu'));
  assert.ok(fbSrc.includes('/api/feedback'));
  const setSrc = _readFileSync('src/components/SettingsModal.tsx', 'utf8');
  assert.ok(setSrc.includes('Refresh App Update (Keep My Data)'));
  assert.ok(setSrc.includes('toggle-demo-safe'));
  const pdaSrc = _readFileSync('src/pages/Pda.tsx', 'utf8');
  assert.ok(pdaSrc.includes('button-pda-feedback'));
  const acadSrc = _readFileSync('src/components/AcademicStudioModal.tsx', 'utf8');
  assert.ok(acadSrc.includes('ExportBridgeButton'));
});


test('Batch 5 Real Outer Widgets: Synced Desk Frame, Pixelbook Pop-Out, Native Android Wallpaper Widget & Shortcuts', () => {
  // 1. Live Sync supports modular-frame & merges latest frame state cleanly
  assert.ok(ALL_LIVE_SYNC_SLOTS.includes('modular-frame'));
  const merged = mergeFrameState(
    { module: 'empty', countdownLabel: 'Old', countdownDate: '2026-12-10', scratchText: '', updatedAt: 1000 },
    { module: 'palm_folio', countdownLabel: 'Finals', countdownDate: '2026-12-15', scratchText: '', updatedAt: 5000 }
  );
  assert.equal(merged.changedLocal, true);
  assert.equal(merged.merged.module, 'palm_folio');
  const summary = computeFrameWidgetSummary(merged.merged, { palmSolved: 3, palmSymbols: 2 });
  assert.equal(summary.badge, 'Palm Folio');
  assert.ok(summary.body.includes('3/9 Trials'));

  // 2. Native Android Wallpaper Widget & Shortcuts exist and are registered
  const manifestXml = _readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
  assert.ok(manifestXml.includes('PocketWidgetProvider'));
  assert.ok(manifestXml.includes('android.app.shortcuts'));
  assert.ok(fs.existsSync('android/app/src/main/java/com/olira45/pocketlibrary/PocketWidgetProvider.java'));
  assert.ok(fs.existsSync('android/app/src/main/res/layout/pocket_widget.xml'));
  assert.ok(fs.existsSync('android/app/src/main/res/xml/pocket_widget_info.xml'));
  const shortcutsXml = _readFileSync('android/app/src/main/res/xml/shortcuts.xml', 'utf8');
  assert.ok(shortcutsXml.includes('scan-note'));

  // 3. PWA manifest & Pda.tsx support Snap & Scan Note shortcut + FloatingMiniWidget
  const pwaManifest = _readFileSync('public/manifest.json', 'utf8');
  assert.ok(pwaManifest.includes('/?action=scan-note'));
  const pdaSrc = _readFileSync('src/pages/Pda.tsx', 'utf8');
  assert.ok(pdaSrc.includes('FloatingMiniWidget'));
  assert.ok(pdaSrc.includes("act === 'scan-note'"));
});

test('Mark IV.2 Offline ML Kit Photo OCR Fallback & Real .PDF/.DOCX/.PPTX Exports', async () => {
  const prevWin = (globalThis as { window?: unknown }).window;
  (globalThis as { window?: unknown }).window = {
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
    AndroidBridge: {
      recognizePageImage: (reqId: string) => {
        const resolver = (globalThis as { window?: { __pocketAndroidResolve?: (id: string, json: string) => void } }).window?.__pocketAndroidResolve;
        resolver?.(reqId, JSON.stringify({ ok: true, text: 'Mass: 12.5 g\nVolume: 4.2 mL' }));
      },
    },
  };
  try {
    const ocrRes = await scanPhotoImage({ base64: 'ZmFrZQ==', focus: 'numbers-table', localOnly: true });
    assert.equal(ocrRes.ok, true);
    assert.equal(ocrRes.usedAi, false);
    assert.match(ocrRes.modeLabel, /ML Kit OCR/);
    assert.ok(ocrRes.extractedText.includes('12.5 g'));
    assert.ok(ocrRes.parsed.numbers.includes(12.5));
  } finally {
    (globalThis as { window?: unknown }).window = prevWin;
  }

  const docInput = {
    title: 'Mark IV Verification Brief',
    subtitle: 'Offline Forge Test',
    summary: 'Validates PDF, DOCX, and PPTX generation without legacy footer stamps.',
    sections: [{ heading: 'Core Result', bullets: ['100% offline deterministic export'] }],
    sources: ['Pocket PDA Test Suite'],
  };
  const pdfText = new TextDecoder().decode(generateForgePdfBytes(docInput));
  assert.ok(pdfText.startsWith('%PDF-1.4'));
  assert.ok(pdfText.includes('Pocket PDA -- Mark V'));
  assert.ok(!pdfText.includes('Mark 1'));
  const docxBytes = await generateForgeDocxBytes(docInput);
  const pptxBytes = await generateForgePptxBytes(docInput);
  assert.equal(docxBytes[0], 0x50);
  assert.equal(docxBytes[1], 0x4b);
  assert.equal(pptxBytes[0], 0x50);
  assert.equal(pptxBytes[1], 0x4b);
});

test('Mark IV.3 Settings removes raw OAuth token inputs and provides token-free native bridges', () => {
  const settingsSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/SettingsModal.tsx'), 'utf8');
  assert.ok(!settingsSrc.includes('Optional Google OAuth Access Token'));
  assert.ok(!settingsSrc.includes('Optional Graph Access Token'));
  assert.ok(settingsSrc.includes('Save Snapshot to Google Drive / OneDrive / Files'));
  assert.ok(settingsSrc.includes('Import Device Calendar'));
  assert.ok(settingsSrc.includes('2-Tap Export to Google Docs / Drive'));
});

test('Mark IV.4 Audio-Ink Timestamp Seek, Live #Subject Tag Routing & 1-Tap Flashcards', () => {
  const tags = extractSubjectTagsFromText('Review #Math derivatives, #Science lab #1, and #Religion notes (#philosophy).');
  assert.deepEqual(tags, ['math', 'science', 'religion', 'philosophy']);
  assert.equal(noteMatchesSubject({ tags: [], title: 'Lecture 4', body: 'Discuss #history causes and #english prose' }, 'history', 'history'), true);
  assert.equal(noteMatchesSubject({ tags: ['#math'], title: 'Homework', body: '' }, 'math', 'math'), true);
  assert.equal(noteMatchesSubject({ tags: ['science'], title: 'Lab', body: '' }, 'religion', 'religion'), false);

  const audioBarSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/AudioRecorderBar.tsx'), 'utf8');
  assert.ok(audioBarSrc.includes('preload="metadata"'));
  assert.ok(audioBarSrc.includes('pendingSeekRef'));
  const pdaSrc = fs.readFileSync(path.join(process.cwd(), 'src/pages/Pda.tsx'), 'utf8');
  assert.ok(pdaSrc.includes('extractSubjectTagsFromText'));
  assert.ok(pdaSrc.includes('inkTimestamps: noteModal.inkTimestamps'));
  const hubSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/LearningHubModal.tsx'), 'utf8');
  assert.ok(hubSrc.includes('button-hub-generate-flashcards'));
  assert.ok(hubSrc.includes('noteMatchesSubject'));
});

test('v4.1.0 Phase 1 Nvidia Shield TV: Leanback Manifest, TV Banner PNG, D-Pad Focus Rings & 10-Foot Scaling', () => {
  const manifest = fs.readFileSync(path.join(process.cwd(), 'android/app/src/main/AndroidManifest.xml'), 'utf8');
  assert.ok(manifest.includes('android.intent.category.LEANBACK_LAUNCHER'));
  assert.ok(manifest.includes('android.software.leanback" android:required="false"'));
  assert.ok(manifest.includes('android.hardware.touchscreen" android:required="false"'));
  assert.ok(manifest.includes('android:banner="@drawable/tv_banner"'));

  const bannerBytes = fs.readFileSync(path.join(process.cwd(), 'android/app/src/main/res/drawable/tv_banner.png'));
  assert.equal(bannerBytes[0], 0x89);
  assert.equal(bannerBytes[1], 0x50);
  assert.equal(bannerBytes[2], 0x4e);
  assert.equal(bannerBytes[3], 0x47);

  const javaSrc = fs.readFileSync(path.join(process.cwd(), 'android/app/src/main/java/com/olira45/pocketlibrary/MainActivity.java'), 'utf8');
  assert.ok(javaSrc.includes('UI_MODE_TYPE_TELEVISION'));
  assert.ok(javaSrc.includes('isTvDevice()'));

  const css = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf8');
  assert.ok(css.includes(':focus-visible'));
  assert.ok(css.includes('html.tv-mode'));
  const shell = fs.readFileSync(path.join(process.cwd(), 'src/components/SpatialRoomShell.tsx'), 'utf8');
  assert.ok(shell.includes("e.key === 'Escape'"));
});

test('v4.1.0 Phase 2 Native Pixel Integration: Live Home Widget & Google Assistant App Actions', () => {
  const shortcuts = fs.readFileSync(path.join(process.cwd(), 'android/app/src/main/res/xml/shortcuts.xml'), 'utf8');
  assert.ok(shortcuts.includes('actions.intent.OPEN_APP_FEATURE'));
  assert.ok(shortcuts.includes('android:key="featureParam"'));
  assert.ok(shortcuts.includes('<capability-binding android:key="actions.intent.OPEN_APP_FEATURE">'));

  const arraysXml = fs.readFileSync(path.join(process.cwd(), 'android/app/src/main/res/values/arrays.xml'), 'utf8');
  assert.ok(arraysXml.includes('shortcut_bible_synonyms'));
  assert.ok(arraysXml.includes('Daily Verse'));

  const javaSrc = fs.readFileSync(path.join(process.cwd(), 'android/app/src/main/java/com/olira45/pocketlibrary/MainActivity.java'), 'utf8');
  assert.ok(javaSrc.includes('resolveRouteFromIntent'));
  assert.ok(javaSrc.includes('featureParam'));

  const pdaSrc = fs.readFileSync(path.join(process.cwd(), 'src/pages/Pda.tsx'), 'utf8');
  assert.ok(pdaSrc.includes('pushFrameToAndroidWidget'));
});

test('v4.1.0 Phase 3 Bootable SD-Card Pocket OS Blueprint & Kiosk Staging', () => {
  const blueprint = fs.readFileSync(path.join(process.cwd(), 'docs/POCKET_OS_SD_BLUEPRINT.md'), 'utf8');
  assert.ok(blueprint.includes('15.6"'));
  assert.ok(blueprint.includes('pocket-os:prep'));
  for (const secret of ['/wp-admin', '/vault-keys', '/master-keys', 'Wednesday Rabbit']) {
    assert.ok(!blueprint.includes(secret), 'Blueprint must not leak ' + secret);
  }
  const prepScript = fs.readFileSync(path.join(process.cwd(), 'scripts/prep-pocket-os.mjs'), 'utf8');
  assert.ok(prepScript.includes('server.mjs'));
  assert.ok(prepScript.includes('start-pocket-os.sh'));
  assert.ok(prepScript.includes('pocket-os.service'));
  const css = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf8');
  assert.ok(css.includes('html.kiosk-mode'));
});

test('Batch 6 Owner Field Manual (EN/ES/FR), Stealth Scrub, Worker Trap Routing & v4.4.0 Seal', () => {
  assert.equal(APP_VERSION, '6.1.5');
  const pkg = JSON.parse(_readFileSync('package.json', 'utf8'));
  assert.equal(pkg.version, '6.1.5');
  const manualSrc = _readFileSync('src/components/FieldManualModal.tsx', 'utf8');
  assert.ok(manualSrc.includes("Owner's Field Manual"));
  assert.ok(manualSrc.includes('Manual de Campo'));
  assert.ok(manualSrc.includes('Manuel de Terrain'));
  const judoSrc = _readFileSync('src/components/CyberJudoShield.tsx', 'utf8');
  const readme = _readFileSync('README.md', 'utf8');
  for (const k of ['Mark IV', '4.4.0', 'PocketWidgetProvider.java', 'ark-core.mjs', '/api/feedback', 'palm-folio', 'modular-frame', 'bible-full.json']) {
    assert.ok(readme.includes(k), k);
  }
  for (const secret of ['/wp-admin', '/vault-keys', '/master-keys', 'Wednesday Rabbit']) {
    assert.ok(!readme.includes(secret), `README must not leak ${secret}`);
    assert.ok(!manualSrc.includes(secret), `FieldManualModal must not leak ${secret}`);
    assert.ok(!judoSrc.includes(secret), `CyberJudoShield must not leak ${secret}`);
  }
  const workerSrc = _readFileSync('worker/index.ts', 'utf8');
  assert.ok(workerSrc.includes('if (isDecoyTrapPath(url.pathname))'), 'Top-level worker fetch must guard decoy traps');
});

import './tinpet-sprint2.test';

import './tinpet-sprint3.test';

import './tinpet-sprint5.test';

test('Mark 5.1.0: SHIELD_TV_10FT policy and Node-safe registry parity', () => {
  assert.equal(DEFAULT_MODALITY_POLICIES.SHIELD_TV_10FT.modality, 'SHIELD_TV_10FT');
  assert.ok(ROOM_MANIFESTS.length >= 4);
  assert.equal(CARTRIDGE_MANIFESTS.filter((c) => c.wing === 'BOTH').length, 25);
});

test('Mark 5.1.0: 15% deadzone rescaling & decagon cosine symmetry', () => {
  assert.equal(rescaleDeadzone(0.1, 0.05).magnitude, 0);
  const fullUp = computeDecagonSectorWeights(0, -1);
  assert.equal(fullUp.filter((w) => w > 0).length, 2);
});

test('Mark 5.1.0: 4-way dominant snapping, Q*bert isometric & dual-wing score isolation', () => {
  const pacSample = sampleControlProfile(0.8, 0.35, 'CARDINAL_4WAY_DOMINANT');
  assert.equal(pacSample.eightWay, 'E');
  const qbertSample = sampleControlProfile(0.7, -0.7, 'ISOMETRIC_DIAGONAL');
  assert.equal(qbertSample.isometricQuad, 'NE');
  saveWingScore('KID', 'enduro', 420, false);
  saveWingScore('PARLOR', 'enduro', 9800, true);
  assert.equal(loadWingScore('KID', 'enduro').bestScore, 420);
  assert.equal(loadWingScore('PARLOR', 'enduro').bestScore, 9800);
});

test('Mark 5.1.0 Seal: v5.1.0 version, private blueprints out of dist, and Mark V core modules', () => {
  assert.equal(APP_VERSION, '6.1.5');
  assert.equal(APP_RELEASE_LABEL, 'Pocket PDA — Mark VI: Colossal');
  const seal = _readFileSync('docs/MARK_V_5_1_SEAL.md', 'utf8');
  for (const k of ['Mark V', '5.1.0', 'engine-64bit.ts', 'DecagonAtariDeck.tsx', 'DiagnosticsOmnitrixRoom.tsx', 'SHIELD_TV_10FT', 'app-registry.ts']) {
    assert.ok(seal.includes(k), `MARK_V_5_1_SEAL.md missing ${k}`);
  }
  const gamesSrc = _readFileSync('src/components/KidGamesHub.tsx', 'utf8');
  assert.ok(!gamesSrc.includes('tapX') && !gamesSrc.includes('tapY'), 'KidGamesHub must enforce zero canvas touch');
  assert.ok(gamesSrc.includes('DecagonAtariDeck'), 'KidGamesHub must mount DecagonAtariDeck');
  const settingsSrc = _readFileSync('src/components/SettingsModal.tsx', 'utf8');
  assert.ok(settingsSrc.includes('button-settings-diagnostics-vault'), 'Diagnostics vault must be tucked at bottom of Settings');
});

test('Mark 5.2.0 Mountain Parity: 21-room registry, SpatialRoomShell 4-Nations inheritance, CAR_DESK audio silence & zero orphaned arcade files', () => {
  const summary = getMountainParitySummary();
  assert.ok(summary.totalRooms >= 21, `Expected >= 21 registered rooms, got ${summary.totalRooms}`);
  assert.equal(summary.protectedSurfaces, 2);
  assert.ok(summary.nations.earthShieldTv >= 21);
  assert.ok(summary.nations.fireCarDesk >= 8);

  const storybook = ROOM_MANIFESTS.find((r) => r.id === 'room.genesis_storybook');
  const chalk = ROOM_MANIFESTS.find((r) => r.id === 'room.kid_chalkboard');
  assert.equal(storybook?.usesEngine64Bit, false);
  assert.equal(chalk?.usesEngine64Bit, false);

  // Confirm orphaned legacy arcade files stay retired
  assert.equal(_existsSync('src/components/KidGalaga.tsx'), false);
  assert.equal(_existsSync('src/components/KidPacMaze.tsx'), false);
  assert.equal(_existsSync('src/components/KidPitfall.tsx'), false);

  // Confirm SpatialRoomShell inherits TinpetBus + Shield TV overscan + Audi Q5 MMI rotary
  const shellSrc = _readFileSync('src/components/SpatialRoomShell.tsx', 'utf8');
  assert.ok(shellSrc.includes('setActiveTinpetRoom'));
  assert.ok(shellSrc.includes('--tinpet-overscan'));
  assert.ok(shellSrc.includes('SHIELD_TV_10FT'));
  assert.ok(shellSrc.includes('CAR_DESK'));

  // Confirm unified sound-fx CAR_DESK silence guardrail
  setSoundFxModality('CAR_DESK');
  assert.equal(isSoundFxSilencedByModality(), true);
  setSoundFxModality('POCKET_PDA');
  assert.equal(isSoundFxSilencedByModality(), false);
});

test('Mark VI v6.1.3: Built-in Database Capability Receipt embeds in PdaStore and exports JSON/Markdown for cross-agent sharing', async () => {
  const { loadPdaStore } = await import('../src/lib/pda-db.ts');
  const { formatCapabilityReceiptMarkdown } = await import('../src/lib/wednesday-capability-receipt.ts');
  const store = loadPdaStore();
  assert.equal(store.capabilityReceipt?.receiptId, 'WED-MARK6-V615-CAPABILITY-RECEIPT');
  assert.equal(store.capabilityReceipt?.version, '6.1.5');
  assert.equal(store.capabilityReceipt?.crossAgentHandshake.coordinator, 'NotebookLM');
  assert.ok(store.capabilityReceipt?.crossAgentHandshake.collaborators.includes('Alpha'));
  assert.ok(store.capabilityReceipt?.crossAgentHandshake.collaborators.includes('Air'));
  assert.ok(store.capabilityReceipt?.crossAgentHandshake.collaborators.includes('Anti-Gravity (Aggie)'));
  const md = formatCapabilityReceiptMarkdown(store.capabilityReceipt);
  assert.ok(md.includes('WED-MARK6-V615-CAPABILITY-RECEIPT'));
  assert.ok(md.includes('NotebookLM'));
});

test('Mark VI v6.1.4: Dual Auto-Sensing Pixel 6 Dark-Glass HUD Widgets, 16-Bit Frogger 110ms Lock & Door Physics ASMR', async () => {
  const { FROGGER_HOP_COOLDOWN_MS } = await import('../src/components/KidGamesHub.tsx');
  const { WING_ASMR_ATMOSPHERES, detectWingAtmosphereFromTitle } = await import('../src/lib/door-physics-asmr.ts');
  assert.equal(FROGGER_HOP_COOLDOWN_MS, 110);
  assert.equal(detectWingAtmosphereFromTitle('Audi Q5 Car Desk'), 'AUDI_VIRTUAL_COCKPIT');
  assert.equal(detectWingAtmosphereFromTitle('Holy Bible Canon'), 'BIBLE_ARCHIVAL_INK');
  assert.equal(detectWingAtmosphereFromTitle('Wednesday Parlor'), 'PARLOR_WALNUT_BRASS');
  assert.ok(WING_ASMR_ATMOSPHERES.COMMAND_OBSIDIAN.surfaceBg.includes('#111622'));

  const summary = computeFrameWidgetSummary({
    module: 'steward_hub',
    countdownLabel: 'Milestone',
    countdownDate: '2026-12-25',
    scratchText: '',
    updatedAt: 1,
  });
  assert.equal(summary.badge, 'v6.1.5 · 64-Bit');
  assert.ok(summary.body.includes('25 Games'));

  const pocketWidgetJava = _readFileSync('android/app/src/main/java/com/olira45/pocketlibrary/PocketWidgetProvider.java', 'utf8');
  assert.ok(pocketWidgetJava.includes('onAppWidgetOptionsChanged'));
  assert.ok(pocketWidgetJava.includes('pocket_widget_compact'));
  const wedWidgetXml = _readFileSync('android/app/src/main/res/layout/wednesday_widget.xml', 'utf8');
  assert.ok(wedWidgetXml.includes('25 Games'));
});

test('Mark VI v6.1.5: The Grand Synthesis Seal (20 Alexandria Pillars, 8 Prayer Virtues, E-Ink NLP & Automotive CAN Lab)', async () => {
  const {
    ALEXANDRIA_20_PILLARS_REGISTRY,
    FLORILEGIUM_EIGHT_VIRTUES_VAULT,
    runKwicConcordanceSearch,
    calculateOfflineLunarEphemeris
  } = await import('../src/lib/alexandria-20-pillars.ts');
  const {
    normalizeTextForBaritoneSpeech,
    cleanPdfPageForImmersionAudio
  } = await import('../src/lib/immersion-reader-engine.ts');
  const {
    inspectLongCodingHexString,
    toggleLongCodingBit,
    simulateEducationalUds0x27Handshake
  } = await import('../src/lib/auto-can-embedded-dossier.ts');
  const { WED_MARK6_V615_CAPABILITY_RECEIPT } = await import('../src/lib/wednesday-capability-receipt.ts');

  assert.equal(WED_MARK6_V615_CAPABILITY_RECEIPT.version, '6.1.5');
  assert.equal(WED_MARK6_V615_CAPABILITY_RECEIPT.androidVersionCode, 32);
  assert.equal(ALEXANDRIA_20_PILLARS_REGISTRY.length, 20);
  assert.equal(FLORILEGIUM_EIGHT_VIRTUES_VAULT.length, 8);
  assert.ok(calculateOfflineLunarEphemeris().phaseName.length > 0);

  const kwic = runKwicConcordanceSearch('knock');
  assert.equal(kwic[0]?.reference, 'Matthew 7:7');

  const spoken = normalizeTextForBaritoneSpeech('Read Matt 7:7 and unlock UDS 0x27 on Mark VI.');
  assert.ok(spoken.includes('Matthew chapter 7, verse 7'));
  assert.ok(spoken.includes('hex 27'));
  assert.ok(spoken.includes('Mark 6'));

  const cleanedPdf = cleanPdfPageForImmersionAudio([
    { text: 'Header Page 1', yNormalized: 0.04 },
    { text: 'Faithful steward-', yNormalized: 0.45 },
    { text: 'ship in the house.', yNormalized: 0.50 },
    { text: 'Footer Copyright', yNormalized: 0.96 }
  ]);
  assert.equal(cleanedPdf, 'Faithful stewardship in the house.');

  const toggled = toggleLongCodingBit('26 00', 0, 0);
  assert.equal(inspectLongCodingHexString(toggled).bytesHex[0], '27');
  assert.ok(simulateEducationalUds0x27Handshake().step1RequestHex.includes('27 01'));
});
