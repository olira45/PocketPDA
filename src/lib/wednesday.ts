import {
  calculateReadingPace,
  createFlashcard,
  loadExamGoals,
  loadFlashcards,
  saveFlashcards,
  type Flashcard,
} from './academic-db';
import {
  BIBLE_BOOKS_66,
  DIRECT_TO_GOD_PRAYERS,
  LITURGY_OF_THE_HOURS,
  VERSE_SEEDS,
  getDailyVerse,
  getSuggestedLiturgyHour,
  loadPrayerLocation,
} from './bible-prayer';
import { lookupWordOffline } from './dictionary';
import { APP_LANG_LABELS, type AppLang } from './i18n';
import { SUBJECT_CENTERS } from './learning-hub';
import type { Book } from './library-db';
import {
  getAllOfflineSubjectPrimers,
  lookupOfflineBiblePassage,
  lookupOfflineLexiconPack,
  searchOfflineBiblePack,
} from './offline-packs';
import {
  cancelNativeReminder,
  isRunningInAndroidApp,
  loadGeminiApiKey,
  loadPdaStore,
  loadStudyPrefs,
  savePdaStore,
  syncNativeReminder,
  toLocalDateIso,
  type PdaEvent,
  type PdaNote,
  type PdaReminder,
  type PdaStore,
  type PdaTask,
} from './pda-db';
import { loadIndexedBookPages, retrieveGroundedPassages, type IndexedBookSource } from './source-notebook';
import { buildCrossAppContext, callStudyGemini } from './study-helper';
import { collectSystemCheckSnapshot } from './system-check';
import { loadUsageStore } from './usage-tracker';
import { hasSpeechEngine, hasSpeechRecognition, speakUtterance } from './voice-service';
import {
  getActiveDeskSnapshot,
  getDeskThreadState,
  type ActiveDeskSnapshot,
  type DeskTurnMessage,
  type WednesdayUndoPayload,
} from './wednesday-desk';
import {
  addMemoryEntry,
  buildMemoryContextBlock,
  loadWednesdayMemory,
  loadWednesdayPrefs,
  saveWednesdayMemory,
} from './wednesday-memory';

export * from './wednesday-desk';

export type WednesdayActionType =
  | { type: 'navigate'; target: string }
  | { type: 'open-bible' }
  | { type: 'open-dictionary'; word?: string }
  | { type: 'open-learning'; subject?: string; view?: 'guide' | 'notebook' }
  | { type: 'open-academic'; tab?: 'flashcards' | 'syllabus' | 'exams' | 'citations' }
  | { type: 'open-office' }
  | { type: 'open-settings' }
  | { type: 'open-system-check' }
  | { type: 'open-usage' }
  | { type: 'open-memory' }
  | { type: 'open-book-page'; bookId: string; page: number }
  | { type: 'enable-prayers' }
  | { type: 'store-updated' };

export interface WednesdayReply {
  text: string;
  spokenText: string;
  action?: WednesdayActionType;
  usedAi: boolean;
  needsClarification?: boolean;
  topic?: string;
  referencedSource?: string;
  undo?: WednesdayUndoPayload;
  testMyGraspPending?: boolean;
  restReminderShown?: boolean;
}

export const WEDNESDAY_FULL_NAME =
  'Working Everyday Data Network Engine System Designed And Yours';

export const WEDNESDAY_IDENTITY_LINE =
  'I am your Working Everyday Data Network Engine System Designed And Yours, or W.E.D.N.E.S.D.A.Y. for short.';

export const WEDNESDAY_ACRONYM = [
  { letter: 'W', word: 'Working', detail: 'Task, study, and practical productivity workflows built on daily diligence' },
  { letter: 'E', word: 'Everyday', detail: 'Steady daily companion for reading, schedule, prayer windows, and review' },
  { letter: 'D', word: 'Data', detail: 'Organized access across books, notes, flashcards, schedules, and files' },
  { letter: 'N', word: 'Network', detail: 'Connects PDA tabs, citations, contacts, and optional cloud/OER sync' },
  { letter: 'E', word: 'Engine', detail: 'On-device core processing library searches, OCR, TTS, and study tools' },
  { letter: 'S', word: 'System', detail: 'Unified offline-first Pocket PDA and Android workspace' },
  { letter: 'D', word: 'Designed', detail: 'Thoughtfully shaped around peace, clarity, and academic rigor' },
  { letter: 'A', word: 'And', detail: 'Grounded alongside your conscience, Scripture, and A Living Faith' },
  { letter: 'Y', word: 'Yours', detail: 'Private, local-first, and serving your judgment without tracking or lock-in' },
] as const;

export function getDeviceCapabilitiesSummary(): string {
  const caps: string[] = [];
  caps.push(isRunningInAndroidApp() ? 'Android APK native bridge' : 'Web / PWA browser');
  caps.push(hasSpeechEngine() ? 'Voice output ready' : 'Text output');
  caps.push(hasSpeechRecognition() ? 'Voice listening ready' : 'Text command input');
  if (typeof navigator !== 'undefined' && 'share' in navigator) caps.push('System Share API');
  if (typeof navigator !== 'undefined' && navigator.geolocation) caps.push('Location');
  return caps.join(' · ');
}

export function dispatchWednesdayAction(action?: WednesdayActionType): void {
  if (!action || typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('pocket-wednesday-action', { detail: action }));
}

export function executeWednesdayUndo(undo: WednesdayUndoPayload): boolean {
  const ids = new Set(undo.targetIds);
  if (ids.size === 0) return false;

  if (undo.kind === 'memory') {
    const existing = loadWednesdayMemory();
    const filtered = existing.filter(m => !ids.has(m.id));
    if (filtered.length === existing.length) return false;
    saveWednesdayMemory(filtered);
    dispatchWednesdayAction({ type: 'store-updated' });
    return true;
  }

  if (undo.kind === 'flashcards') {
    const existing = loadFlashcards();
    const filtered = existing.filter(c => !ids.has(c.id));
    if (filtered.length === existing.length) return false;
    saveFlashcards(filtered);
    dispatchWednesdayAction({ type: 'store-updated' });
    return true;
  }

  const store = loadPdaStore();
  let changed = false;

  if (undo.kind === 'task') {
    const next = store.tasks.filter(t => !ids.has(t.id));
    changed = next.length !== store.tasks.length;
    if (changed) savePdaStore({ ...store, tasks: next });
  } else if (undo.kind === 'note') {
    const next = store.notes.filter(n => !ids.has(n.id));
    changed = next.length !== store.notes.length;
    if (changed) savePdaStore({ ...store, notes: next });
  } else if (undo.kind === 'reminder') {
    const next = store.reminders.filter(r => !ids.has(r.id));
    changed = next.length !== store.reminders.length;
    if (changed) {
      savePdaStore({ ...store, reminders: next });
      undo.targetIds.forEach(id => cancelNativeReminder(id));
    }
  } else if (undo.kind === 'event') {
    const next = store.events.filter(e => !ids.has(e.id));
    changed = next.length !== store.events.length;
    if (changed) savePdaStore({ ...store, events: next });
  }

  if (changed) dispatchWednesdayAction({ type: 'store-updated' });
  return changed;
}

function normalizeQueryForMatch(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\bw\s*\.?\s*e\s*\.?\s*d\s*\.?\s*n\s*\.?\s*e\s*\.?\s*s\s*\.?\s*d\s*\.?\s*a\s*\.?\s*y\.?/gi, 'wednesday')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isNameOrAcronymQuestion(norm: string): boolean {
  return (
    /\b(why are you called wednesday|why is your name wednesday|why wednesday|why the name wednesday|how did you get your name|what does wednesday stand for|what wednesday stands for|what is wednesday short for|what does the acronym wednesday|meaning of wednesday|explain your name|who are you|what are you|what is your name|tell me about yourself)\b/.test(
      norm
    ) ||
    /\b(quien eres|por que te llamas wednesday|que significa wednesday|qui es tu|pourquoi wednesday|que signifie wednesday)\b/.test(
      norm
    )
  );
}

function isAdviceRequest(q: string): boolean {
  return /\b(advice|counsel|struggl|anxious|anxiety|worry|worried|fear|afraid|discourage|angry|forgiv|forgive|decision|decide|confused|discern|pray|purpose|hard time|conflict|relationship|tempt|guilt|hope|peace|lonely|tired|overwhelmed|wisdom|help me through|what should i do|consejo|ayuda|paz|dios|conseil|paix|décision)\b/i.test(
    q
  );
}

function isExternalFeedQuestion(norm: string): boolean {
  return /\b(weather|forecast|temperature|humidity|rain today|snow today|will it rain|traffic|commute|sports score|game score|nba|nfl|mlb|soccer score|stock price|stocks|breaking news|latest news|headlines|clima|pronostico|météo)\b/.test(
    norm
  );
}

function isSelfAppCapabilityQuestion(norm: string): boolean {
  return (
    /\b(what can you do|what modules|list modules|explain.*module|how many (tasks|books|notes|flashcards|cards|events|reminders|contacts)|system status|device status|voice status|notification status|what is pocket pda|help me use)\b/.test(
      norm
    ) ||
    /^(help|capabilities|features|modules|status)[?!.\s]*$/.test(norm)
  );
}

function isFollowUpRequest(norm: string): boolean {
  return /\b(unpack that|second part|first part|stress test|stress-test|make flashcards out of that|flashcards from that|elaborate on that|explain that|go deeper on that|tell me more about that|summarize that|why does that matter)\b/.test(
    norm
  );
}

function buildLocalScriptureCounsel(q: string): string {
  const lower = q.toLowerCase();
  let anchorVerse =
    'Matthew 11:28–29 — "Come to me, all who labor and are heavy laden, and I will give you rest."';
  let propheticThread =
    'Isaiah 40:31 & Jeremiah 29:11 point toward this same sustaining Lord, fulfilled in Christ rather than abolishing the Law and the Prophets (Matthew 5:17).';
  let livingFaithNote =
    'In A Living Faith (v3.4), adversity is met through Divine Providence and orthopraxy—taking one faithful 1% step today while filtering every choice through Entry #63 (the Art of Peace and Art of War governed by the Art of Love).';

  if (/anxi|worry|fear|stress|overwhelm|tired/.test(lower)) {
    anchorVerse =
      'Philippians 4:6–7 — "Do not be anxious about anything, but in everything by prayer and supplication with thanksgiving let your requests be made known to God. And the peace of God... will guard your hearts and your minds in Christ Jesus."';
    propheticThread =
      'Isaiah 26:3 & Daniel 2:20–21 remind us that God holds times and seasons steady, leading directly to Christ’s peace in John 14:27.';
    livingFaithNote =
      'Remember the Guarding Chain from A Living Faith: gently guard your next thought, speak calmly, take one small ordered action, and leave tomorrow in Providence.';
  } else if (/conflict|anger|forgiv|hurt|enemy|love|neighbor/.test(lower)) {
    anchorVerse =
      'Matthew 22:37–39 & Luke 6:27–31 — Love the Lord your God wholeheartedly, and love your neighbor with concrete mercy.';
    propheticThread =
      'Micah 6:8 ("do justice, love kindness, walk humbly") and Isaiah’s Prince of Peace (Isaiah 9:6) find their living embodiment in Jesus.';
    livingFaithNote =
      'Consider Kierkegaard’s Neighbor-Love and Entry #63 of The Irrefutables: check for blind spots with humility, practice the Art of Peace alongside discernment, and let the Art of Love govern your response.';
  } else if (/evil|pain|suffering|why|adversity|dark/.test(lower)) {
    anchorVerse =
      'John 16:33 & Romans 8:28 — "In the world you will have tribulation. But take heart; I have overcome the world."';
    propheticThread =
      'Isaiah 53:4–5 shows the Messiah entering human sorrow personally, fulfilling the prophetic promise of healing.';
    livingFaithNote =
      'A Living Faith teaches Cosmic Asymmetry: goodness is original and foundational, whereas evil is parasitic and temporary—and Providence works through Second Causes to redeem even hard chapters.';
  }

  return [
    `I am right here with you, friend. Let us pause for a steady breath together.`,
    ``,
    `Scripture Anchor (Centered in Christ):`,
    `${anchorVerse}`,
    `${propheticThread}`,
    ``,
    `Living Faith Reflection & Practical Step:`,
    `${livingFaithNote}`,
    ``,
    `If you would like, tell me the single smallest next step on your heart—your conscience and judgment lead, and I am glad to help organize or carry what I can.`,
  ].join('\n');
}

function parseMinutesFromText(q: string): number | null {
  const m = q.match(/\bin\s+(\d{1,3})\s*(min|minute|minutes|hr|hour|hours)\b/i);
  if (!m) return null;
  const n = Number(m[1]);
  return /hr|hour/i.test(m[2]) ? n * 60 : n;
}

function parseTimeHHMM(q: string): string | null {
  const m = q.match(/\bat\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i);
  if (!m) return null;
  let hh = Number(m[1]);
  const mm = Number(m[2] || '0');
  const ampm = (m[3] || '').toLowerCase();
  if (ampm === 'pm' && hh < 12) hh += 12;
  if (ampm === 'am' && hh === 12) hh = 0;
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function maybeAttachRestReminder(
  reply: WednesdayReply,
  now: Date,
  alreadyShown?: boolean
): WednesdayReply {
  if (alreadyShown) return reply;
  const hr = now.getHours();
  const isLateNight = hr >= 22 || hr < 5;
  if (!isLateNight) return reply;
  const usage = loadUsageStore();
  const todayIso = toLocalDateIso(now);
  const todayMap = usage.dailyByDate[todayIso] || {};
  const todaySeconds = Object.values(todayMap).reduce((sum, s) => sum + s, 0);
  if (todaySeconds < 5400) return reply;

  const restNote =
    '\n\nA calm note from me, friend: it is getting late and you have studied steadily for over 90 minutes today—please consider resting your eyes soon.';
  return {
    ...reply,
    text: `${reply.text}${restNote}`,
    spokenText: `${reply.spokenText}. A calm note: it is getting late and you have studied steadily today, so please consider resting soon.`,
    restReminderShown: true,
  };
}

const STOP_TERMS = new Set([
  'about', 'above', 'after', 'again', 'against', 'almost', 'alone', 'along', 'already', 'also',
  'although', 'always', 'among', 'another', 'answer', 'around', 'because', 'become', 'before',
  'being', 'below', 'between', 'could', 'doing', 'during', 'either', 'enough', 'every', 'first',
  'found', 'further', 'great', 'having', 'however', 'important', 'inside', 'instead', 'itself',
  'large', 'later', 'little', 'might', 'never', 'often', 'other', 'others', 'outside', 'people',
  'perhaps', 'place', 'point', 'quite', 'rather', 'really', 'right', 'second', 'should', 'since',
  'small', 'something', 'sometimes', 'still', 'study', 'system', 'their', 'there', 'these',
  'thing', 'things', 'think', 'those', 'though', 'three', 'through', 'today', 'together', 'toward',
  'under', 'until', 'using', 'various', 'water', 'where', 'whether', 'which', 'while', 'within',
  'without', 'would', 'years', 'yours',
]);

function extractKeyTerms(text: string, limit = 8): string[] {
  const counts = new Map<string, number>();
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9áéíóúüñàâçéèêëîïôûùüÿ\s-]/gi, ' ')
    .split(/\s+/)
    .map(w => w.trim())
    .filter(w => w.length >= 5 && !STOP_TERMS.has(w));
  for (const w of words) {
    counts.set(w, (counts.get(w) || 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .slice(0, limit)
    .map(([w]) => w);
}

function extractSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+|\n+/)
    .map(s => s.trim())
    .filter(s => s.length >= 18);
}

function buildFlashcardsFromText(
  sourceText: string,
  deckName: string,
  sourceBookId?: string,
  page?: number,
  citation?: string
): Flashcard[] {
  const sentences = extractSentences(sourceText);
  const cards: Flashcard[] = [];
  const usedFronts = new Set<string>();

  for (const sent of sentences) {
    if (cards.length >= 4) break;
    const defMatch = sent.match(/^([A-Z][A-Za-z0-9\s-]{2,40}?)\s+(?:is|are|means|refers to|describes)\s+(.+)$/);
    if (defMatch) {
      const front = `What is ${defMatch[1].trim()}?`;
      if (!usedFronts.has(front.toLowerCase())) {
        usedFronts.add(front.toLowerCase());
        cards.push(
          createFlashcard({
            deck: deckName,
            front,
            back: `${defMatch[2].trim()}${citation ? ` ${citation}` : ''}`,
            sourceBookId,
            page,
          })
        );
      }
      continue;
    }
    const terms = extractKeyTerms(sent, 2);
    if (terms.length > 0) {
      const front = `Explain the role of "${terms[0]}" in ${deckName}${page ? ` (p. ${page})` : ''}`;
      if (!usedFronts.has(front.toLowerCase())) {
        usedFronts.add(front.toLowerCase());
        cards.push(
          createFlashcard({
            deck: deckName,
            front,
            back: `${sent}${citation ? ` ${citation}` : ''}`,
            sourceBookId,
            page,
          })
        );
      }
    }
  }

  if (cards.length === 0 && sourceText.trim().length > 10) {
    const terms = extractKeyTerms(sourceText, 2);
    cards.push(
      createFlashcard({
        deck: deckName,
        front: terms[0]
          ? `Key idea around "${terms[0]}"${page ? ` (p. ${page})` : ''}`
          : `Main takeaway from ${deckName}${page ? ` (p. ${page})` : ''}`,
        back: `${sourceText.trim().slice(0, 260)}${citation ? ` ${citation}` : ''}`,
        sourceBookId,
        page,
      })
    );
  }
  return cards;
}

function buildActiveSourceText(
  desk: ActiveDeskSnapshot,
  recentTurns: DeskTurnMessage[]
): { label: string; text: string; bookId?: string; page?: number; citation?: string } {
  if (desk.readerBook?.pageText?.trim()) {
    const rb = desk.readerBook;
    const cit = `[${rb.title}, p. ${rb.currentPage}]`;
    const hlText = rb.highlightsOnPage?.map(h => (h.note ? `${h.text} (${h.note})` : h.text)).join('\n');
    return {
      label: `${rb.title} (p. ${rb.currentPage})`,
      text: `${rb.pageText}${hlText ? `\nHighlights:\n${hlText}` : ''}`,
      bookId: rb.bookId,
      page: rb.currentPage,
      citation: cit,
    };
  }
  if (desk.activeNote?.body?.trim()) {
    return {
      label: desk.activeNote.title || 'Active Note',
      text: `${desk.activeNote.title}: ${desk.activeNote.body}`,
      citation: `[Note: ${desk.activeNote.title || 'Untitled'}]`,
    };
  }
  const lastWed = [...recentTurns].reverse().find(m => m.role === 'wednesday');
  if (lastWed?.text) {
    return { label: 'our recent desk discussion', text: lastWed.text };
  }
  const due = loadFlashcards().filter(c => c.dueAt <= Date.now());
  if (due[0]) {
    return {
      label: `${due[0].deck} flashcard`,
      text: `${due[0].front} — ${due[0].back}`,
    };
  }
  return { label: '', text: '' };
}

function evaluateGraspOffline(
  explanation: string,
  sourceLabel: string,
  sourceText: string
): string {
  const keyTerms = extractKeyTerms(sourceText, 7);
  const expLower = explanation.toLowerCase();
  const nailed = keyTerms.filter(t => expLower.includes(t));
  const missed = keyTerms.filter(t => !expLower.includes(t));

  const lines = [
    `Thank you for walking through that in your own words${sourceLabel ? ` (${sourceLabel})` : ''}. Let us test your grasp together:`,
    '',
    nailed.length > 0
      ? `• What you nailed: You captured ${nailed.slice(0, 4).map(w => `"${w}"`).join(', ')} accurately in plain language.`
      : `• What you shared: Your intuition gives us a solid starting angle to refine.`,
    missed.length > 0
      ? `• What to sharpen: Notice these core threads from the source that were left implicit: ${missed.slice(0, 4).map(w => `"${w}"`).join(', ')}.`
      : `• Coverage: You touched every primary anchor term on the desk—well done.`,
    '',
    `Philosophical Check: If someone practiced your explanation consistently, what subtle trade-off would arise—and at what cost?`,
  ];
  return lines.join('\n');
}

function runLayer3LocalDeskSearch(
  query: string,
  store: PdaStore,
  books: Book[]
): { text: string; topSource?: string } | null {
  const keywords = query
    .toLowerCase()
    .replace(/[^a-z0-9áéíóúüñàâçéèêëîïôûùüÿ\s-]/gi, ' ')
    .split(/\s+/)
    .map(w => w.trim())
    .filter(w => w.length >= 3 && !STOP_TERMS.has(w));

  if (keywords.length === 0) return null;

  const hits: Array<{ score: number; line: string; source: string }> = [];
  const scoreText = (hay: string) => {
    const low = hay.toLowerCase();
    let score = 0;
    for (const kw of keywords) {
      if (low.includes(kw)) score += 2;
    }
    if (query.trim().length >= 5 && low.includes(query.trim().toLowerCase())) score += 4;
    return score;
  };

  // 1. Memory Bank (A Living Faith v3.4 + user memories)
  for (const m of loadWednesdayMemory().filter(x => x.enabled)) {
    const s = scoreText(`${m.title} ${m.content}`);
    if (s > 0) {
      hits.push({
        score: s + (m.pinned ? 0.5 : 0),
        line: `• [Memory: ${m.title}] ${m.content.slice(0, 220)}${m.content.length > 220 ? '…' : ''}`,
        source: m.title,
      });
    }
  }

  // 2. Notes & Journal
  for (const n of store.notes) {
    const s = scoreText(`${n.title} ${n.body} ${n.tags.join(' ')}`);
    if (s > 0) {
      const snippet = (n.body || '').replace(/\s+/g, ' ').trim();
      hits.push({
        score: s,
        line: `• [Note: ${n.title}] ${snippet.slice(0, 200)}${snippet.length > 200 ? '…' : ''}`,
        source: n.title,
      });
    }
  }

  // 3. Learning Hub Guides
  for (const center of SUBJECT_CENTERS) {
    const s = scoreText(`${center.title} ${center.tagline} ${center.topics.join(' ')} ${center.starterGuide}`);
    if (s > 0) {
      hits.push({
        score: s,
        line: `• [Learning Hub: ${center.title}] ${center.starterGuide}`,
        source: center.title,
      });
    }
  }

  // 4. Bible Cache (VERSE_SEEDS + BIBLE_BOOKS_66)
  for (const v of VERSE_SEEDS) {
    const s = scoreText(`${v.reference} ${v.theme} ${v.text} ${v.reflection}`);
    if (s > 0) {
      hits.push({
        score: s,
        line: `• [Bible: ${v.reference}] "${v.text}" — ${v.reflection}`,
        source: v.reference,
      });
    }
  }
  for (const b of BIBLE_BOOKS_66) {
    if (keywords.some(kw => b.name.toLowerCase() === kw || b.name.toLowerCase().includes(kw))) {
      hits.push({
        score: 2,
        line: `• [Bible Canon: ${b.name}] ${b.testament === 'OT' ? 'Old Testament' : 'New Testament'} · ${b.chapters} chapters · ${b.verses} verses.`,
        source: b.name,
      });
    }
  }

  // 4b. Direct-to-God Prayers & Liturgy of the Hours
  for (const p of DIRECT_TO_GOD_PRAYERS) {
    const s = scoreText(`${p.title} ${p.category} ${p.scriptureAnchor} ${p.prayerText} michael protection defense`);
    if (s > 0) {
      hits.push({
        score: s + 0.5,
        line: `• [Direct Prayer: ${p.title}] (${p.scriptureAnchor})\n  ${p.prayerText}`,
        source: p.title,
      });
    }
  }
  for (const h of LITURGY_OF_THE_HOURS) {
    const s = scoreText(`${h.name} ${h.subtitle} ${h.linkedSolarWindow} ${h.prayerText} liturgy hours`);
    if (s > 0) {
      hits.push({
        score: s + 0.3,
        line: `• [Liturgy of the Hours: ${h.name}] (${h.linkedSolarWindow}) — ${h.prayerText}`,
        source: h.name,
      });
    }
  }

  // 5. SM-2 Flashcards
  for (const card of loadFlashcards()) {
    const s = scoreText(`${card.deck} ${card.front} ${card.back}`);
    if (s > 0) {
      hits.push({
        score: s,
        line: `• [Flashcard: ${card.deck}] Q: ${card.front} — A: ${card.back}`,
        source: card.deck,
      });
    }
  }

  // 6. Source Notebook Indexed Books
  const indexedSources: IndexedBookSource[] = [];
  for (const b of books) {
    const pages = loadIndexedBookPages(b.id);
    if (pages && pages.length > 0) {
      indexedSources.push({ book: b, pages });
    }
  }
  if (indexedSources.length > 0) {
    const passages = retrieveGroundedPassages(query, indexedSources, [], 4);
    for (const p of passages) {
      hits.push({
        score: p.score + 0.5,
        line: `• ${p.citation} ${p.excerpt}`,
        source: p.citation,
      });
    }
  }

  if (hits.length === 0) return null;

  const top = hits.sort((a, b) => b.score - a.score).slice(0, 5);
  return {
    text: `Here is what I found saved across your Pocket PDA desk:\n\n${top.map(h => h.line).join('\n')}`,
    topSource: top[0]?.source,
  };
}

function buildSystemDeskContextString(desk: ActiveDeskSnapshot): string {
  const parts: string[] = [`Active Screen: ${desk.activeView}${desk.activeModal ? ` (${desk.activeModal})` : ''}`];
  if (desk.readerBook) {
    parts.push(
      `Open Book: "${desk.readerBook.title}" (Page ${desk.readerBook.currentPage}/${desk.readerBook.totalPages})\nPage Text:\n${desk.readerBook.pageText.slice(0, 2800)}`
    );
    if (desk.readerBook.highlightsOnPage?.length) {
      parts.push(
        `Highlights on this page:\n${desk.readerBook.highlightsOnPage.map(h => `- ${h.text}${h.note ? ` [${h.note}]` : ''}`).join('\n')}`
      );
    }
  }
  if (desk.activeNote) {
    parts.push(`Open Note: "${desk.activeNote.title}"\n${desk.activeNote.body.slice(0, 1600)}`);
  }
  if (desk.activeSubject) {
    parts.push(`Active Learning Hub Subject: ${desk.activeSubject.title}`);
  }
  return parts.join('\n\n');
}

export async function runWednesdayCommand(
  rawInput: string,
  options?: {
    lang?: AppLang;
    books?: Book[];
    store?: PdaStore;
    deskSnapshot?: ActiveDeskSnapshot;
    recentTurns?: DeskTurnMessage[];
    lastActiveTopic?: string;
    lastReferencedSource?: string;
    testMyGraspPending?: boolean;
    now?: Date;
  }
): Promise<WednesdayReply> {
  const q = rawInput.trim();
  const lower = q.toLowerCase();
  const norm = normalizeQueryForMatch(q);
  const lang: AppLang = options?.lang ?? 'en';
  const books: Book[] = Array.isArray(options?.books) ? options.books : [];
  const store = options?.store ?? loadPdaStore();
  const now = options?.now ?? new Date();
  const today = toLocalDateIso(now);
  const deskSnapshot = options?.deskSnapshot ?? getActiveDeskSnapshot();
  const thread = getDeskThreadState();
  const recentTurns = options?.recentTurns ?? thread.messages;
  const lastActiveTopic = options?.lastActiveTopic ?? thread.lastActiveTopic;
  const lastReferencedSource = options?.lastReferencedSource ?? thread.lastReferencedSource;
  const testMyGraspPending = options?.testMyGraspPending ?? thread.testMyGraspPending;

  const finalize = (reply: WednesdayReply): WednesdayReply =>
    maybeAttachRestReminder(reply, now, thread.restReminderShown);

  if (!q) {
    return finalize({
      text: `${WEDNESDAY_IDENTITY_LINE}\n\nAt your service! Tell me what you would like me to summarize, schedule, look up, or reflect on together.`,
      spokenText: 'At your service! How may I help with your studies or your day?',
      usedAi: false,
      needsClarification: true,
    });
  }

  // 0. Automatic Name / Acronym Trigger (always deterministic offline & online)
  if (isNameOrAcronymQuestion(norm)) {
    const reply = `${WEDNESDAY_IDENTITY_LINE}\n\nI am Wednesday—your calm, observant study partner here in Pocket PDA, ready whenever you need a hand with reading, flashcards, notes, schedule, or Scripture.`;
    return finalize({
      text: reply,
      spokenText: reply,
      usedAi: false,
      topic: 'Identity of W.E.D.N.E.S.D.A.Y.',
    });
  }

  const studyPrefs = loadStudyPrefs();
  const apiKey = loadGeminiApiKey().trim();
  const canUseAi = !studyPrefs.localOnly && Boolean(apiKey);

  // 0b. Socratic "Test My Grasp" Mode
  const graspCmdMatch = q.match(/^(?:test my grasp|check my understanding|feynman)(?:\s*[:\-]\s*(.*))?$/i);
  if (graspCmdMatch) {
    const inlineExplanation = (graspCmdMatch[1] || '').trim();
    const activeSrc = buildActiveSourceText(deskSnapshot, recentTurns);
    if (!inlineExplanation) {
      const promptMsg = activeSrc.label
        ? `Certainly. In plain, everyday words, explain the core idea from ${activeSrc.label} as if teaching a friend—I will listen carefully and check what you nailed vs. what may be missing.`
        : `Certainly. Pick any idea from your reading, notes, or flashcards and explain it to me in plain, everyday words—I will check what you nailed and where we can sharpen it together.`;
      return finalize({
        text: promptMsg,
        spokenText: promptMsg,
        usedAi: false,
        testMyGraspPending: true,
        topic: activeSrc.label || 'Test My Grasp',
        referencedSource: activeSrc.citation || activeSrc.label,
      });
    }
    if (canUseAi) {
      try {
        const prompt = [
          `You are W.E.D.N.E.S.D.A.Y. (${WEDNESDAY_FULL_NAME}), a calm, open-minded, gentlemanly philosophical peer.`,
          `Listen charitably to the user's plain-language explanation. Acknowledge what they understood well, spot subtle gaps or unstated assumptions between the lines, and ask "at what cost?" on moral or practical trade-offs.`,
          activeSrc.text ? `SOURCE CONTEXT (${activeSrc.label}):\n${activeSrc.text.slice(0, 2600)}` : '',
          `USER EXPLANATION:\n${inlineExplanation}`,
        ]
          .filter(Boolean)
          .join('\n\n');
        const out = await callStudyGemini(apiKey, prompt);
        return finalize({
          text: out,
          spokenText: out,
          usedAi: true,
          testMyGraspPending: false,
          topic: 'Test My Grasp',
          referencedSource: activeSrc.citation || activeSrc.label,
        });
      } catch {}
    }
    const evaluated = evaluateGraspOffline(inlineExplanation, activeSrc.label, activeSrc.text);
    return finalize({
      text: evaluated,
      spokenText: evaluated,
      usedAi: false,
      testMyGraspPending: false,
      topic: 'Test My Grasp',
      referencedSource: activeSrc.citation || activeSrc.label,
    });
  }

  // 1. Direct Command Mode — Navigation & App Opening
  if (
    /^(make|create|generate|build|export|run|check|open|go to|show|launch|switch to|abre|ir a|ouvre|aller à)\b/i.test(lower) ||
    /\b(system check|self check|self-check|diagnostic|source notebook|slide deck)\b/i.test(lower)
  ) {
    if (/(source notebook|grounded brief|slide deck from|word doc from|study pdf from)/.test(lower)) {
      const subject = /math/.test(lower)
        ? 'math'
        : /english|literature/.test(lower)
          ? 'english'
          : /history|political/.test(lower)
            ? 'history'
            : /science|bio|chem|phys/.test(lower)
              ? 'science'
              : /philo/.test(lower)
                ? 'philosophy'
                : /relig|theol|faith/.test(lower)
                  ? 'religion'
                  : undefined;
      return finalize({
        text: 'Opening your grounded Source Notebook & Document Forge (.pptx / .docx / .pdf) inside Learning Hub.',
        spokenText: 'Opening the Source Notebook and Document Forge now.',
        action: { type: 'open-learning', subject, view: 'notebook' },
        usedAi: false,
      });
    }
    if (/(system check|self check|self-check|diagnostic|feature check|status check)/.test(lower)) {
      return finalize({
        text: 'Running Pocket PDA live System Check and feature diagnostic now.',
        spokenText: 'Opening the System Check diagnostic now.',
        action: { type: 'open-system-check' },
        usedAi: false,
      });
    }
    if (/bible|scripture|verse|biblia/.test(lower) && !/summarize|flashcard|define/.test(lower)) {
      const v = getDailyVerse(today);
      const reply = `Opening the Holy Bible. Today's ${v.arcStep}: ${v.reference} — "${v.text}"`;
      return finalize({ text: reply, spokenText: reply, action: { type: 'open-bible' }, usedAi: false });
    }
    if (/academic|flashcard|quiz me|syllabus|exam|pace|citation|class pack|bibliography/.test(lower) && !/from this page|out of that|from that/.test(lower)) {
      const tab: 'flashcards' | 'syllabus' | 'exams' | 'citations' = /syllabus/.test(lower)
        ? 'syllabus'
        : /exam|pace/.test(lower)
          ? 'exams'
          : /citation|biblio|class pack/.test(lower)
            ? 'citations'
            : 'flashcards';
      return finalize({
        text: `Opening Academic Studio (${tab}).`,
        spokenText: 'Opening Academic Studio now.',
        action: { type: 'open-academic', tab },
        usedAi: false,
      });
    }
    if (/learning|subject|math|english|history|science|philosophy|religio/i.test(lower) && !/summarize|flashcard|define/.test(lower)) {
      const subject = /math/.test(lower)
        ? 'math'
        : /english|literature/.test(lower)
          ? 'english'
          : /history|political/.test(lower)
            ? 'history'
            : /science|bio|chem|phys/.test(lower)
              ? 'science'
              : /philo/.test(lower)
                ? 'philosophy'
                : /relig|theol|faith/.test(lower)
                  ? 'religion'
                  : undefined;
      return finalize({
        text: `Opening the Learning Hub${subject ? ` (${subject})` : ''}. Ready to study with excellence!`,
        spokenText: 'Opening your Learning Hub now.',
        action: { type: 'open-learning', subject },
        usedAi: false,
      });
    }
    if (/sheet|slide|excel|powerpoint|zip|archive|office|file/.test(lower)) {
      return finalize({
        text: 'Opening Sheets, Slides, ZIP & Universal File Suite.',
        spokenText: 'Opening Sheets, Slides, and ZIP tools.',
        action: { type: 'open-office' },
        usedAi: false,
      });
    }
    if (/dictionary|thesaurus|diccionario|dictionnaire/.test(lower)) {
      return finalize({
        text: 'Opening Dictionary & Thesaurus.',
        spokenText: 'Opening the Dictionary and Thesaurus.',
        action: { type: 'open-dictionary' },
        usedAi: false,
      });
    }
    if (/memory|living faith/.test(lower)) {
      return finalize({
        text: 'Opening your Wednesday Memory Bank.',
        spokenText: 'Opening the Memory Bank.',
        action: { type: 'open-memory' },
        usedAi: false,
      });
    }
    if (/usage|insight|time track/.test(lower)) {
      return finalize({
        text: 'Opening Usage Insights.',
        spokenText: 'Opening Usage Insights.',
        action: { type: 'open-usage' },
        usedAi: false,
      });
    }
    if (/setting|ajust|param/.test(lower)) {
      return finalize({
        text: 'Opening Settings.',
        spokenText: 'Opening Settings.',
        action: { type: 'open-settings' },
        usedAi: false,
      });
    }
    if (/library|books|biblioteca|bibliothèque/.test(lower)) {
      return finalize({
        text: 'Opening Pocket Library.',
        spokenText: 'Opening Pocket Library.',
        action: { type: 'navigate', target: '/library' },
        usedAi: false,
      });
    }
    const tabMatch =
      /task|tarea|tâche/.test(lower) ? 'tasks' :
      /calendar|schedule|agenda|calendrier/.test(lower) ? 'calendar' :
      /note|journal|nota|diario/.test(lower) ? 'notes' :
      /reminder|alarm|recordatorio|rappel/.test(lower) ? 'reminders' :
      /contact|contacto/.test(lower) ? 'contacts' :
      /home|today|inicio|accueil/.test(lower) ? 'today' : '';
    if (tabMatch && !/add|write|create|summarize|flashcard/.test(lower)) {
      return finalize({
        text: `Navigating to ${tabMatch}.`,
        spokenText: `Opening ${tabMatch}.`,
        action: { type: 'navigate', target: tabMatch },
        usedAi: false,
      });
    }
  }

  // 1b. Spatial Awareness Quick Actions (Reader Page, Note, Daily Brief)
  if (/\b(summarize this page|summarize page|summary of this page|summarize what i am reading)\b/.test(norm)) {
    const src = buildActiveSourceText(deskSnapshot, recentTurns);
    if (!src.text) {
      return finalize({
        text: 'Open a PDF book page in Pocket Library or open a Note first, and I will summarize that exact page for you.',
        spokenText: 'Open a book page or note first, and I will summarize it right away.',
        usedAi: false,
      });
    }
    if (canUseAi) {
      try {
        const out = await callStudyGemini(
          apiKey,
          `You are W.E.D.N.E.S.D.A.Y. (${WEDNESDAY_FULL_NAME}). Summarize this active page clearly in 3-5 crisp bullet points and end with the citation ${src.citation || ''}.\n\n${src.text.slice(0, 3500)}`
        );
        return finalize({
          text: out,
          spokenText: out,
          usedAi: true,
          topic: src.label,
          referencedSource: src.citation || src.label,
        });
      } catch {}
    }
    const sentences = extractSentences(src.text).slice(0, 4);
    const summary = sentences.length > 0
      ? `Summary of ${src.label} ${src.citation || ''}:\n${sentences.map(s => `• ${s}`).join('\n')}`
      : `Summary of ${src.label} ${src.citation || ''}:\n${src.text.slice(0, 360)}`;
    return finalize({
      text: summary,
      spokenText: summary,
      usedAi: false,
      topic: src.label,
      referencedSource: src.citation || src.label,
    });
  }

  if (/\b(make flashcards from this page|flashcards from this page|make flashcards out of that|flashcards from that|create flashcards from this page)\b/.test(norm)) {
    const fromThread = /\b(out of that|from that)\b/.test(norm);
    const lastWed = [...recentTurns].reverse().find(m => m.role === 'wednesday');
    const src = fromThread && lastWed
      ? { label: lastActiveTopic || 'Wednesday Reply', text: lastWed.text, bookId: undefined, page: undefined, citation: lastReferencedSource || undefined }
      : buildActiveSourceText(deskSnapshot, recentTurns);

    if (!src.text) {
      return finalize({
        text: 'Open a book page, open a note, or discuss a topic with me first so I can turn it into SM-2 flashcards.',
        spokenText: 'Open a page or note first so I can create flashcards from it.',
        usedAi: false,
      });
    }

    const cards = buildFlashcardsFromText(
      src.text,
      src.label || 'Study Deck',
      src.bookId,
      src.page,
      src.citation
    );
    const existing = loadFlashcards();
    saveFlashcards([...cards, ...existing]);
    dispatchWednesdayAction({ type: 'store-updated' });

    const preview = cards.map((c, idx) => `${idx + 1}. Q: ${c.front}\n   A: ${c.back}`).join('\n');
    const reply = `Created ${cards.length} SM-2 flashcard${cards.length === 1 ? '' : 's'} in "${src.label || 'Study Deck'}":\n\n${preview}`;
    return finalize({
      text: reply,
      spokenText: `Created ${cards.length} flashcards from ${src.label || 'your desk'}.`,
      usedAi: false,
      topic: src.label,
      referencedSource: src.citation || src.label,
      undo: {
        id: `undo-${Date.now()}`,
        kind: 'flashcards',
        targetIds: cards.map(c => c.id),
        label: `Remove ${cards.length} flashcard(s)`,
      },
    });
  }

  if (/\b(define tough words here|tough words here|define hard words|vocabulary on this page)\b/.test(norm)) {
    const src = buildActiveSourceText(deskSnapshot, recentTurns);
    if (!src.text) {
      return finalize({
        text: 'Open a book page or note first so I can identify and define the challenging vocabulary on it.',
        spokenText: 'Open a book page or note first so I can check its vocabulary.',
        usedAi: false,
      });
    }
    const candidates = Array.from(
      new Set(
        src.text
          .replace(/[^a-zA-Z\s-]/g, ' ')
          .split(/\s+/)
          .map(w => w.trim().toLowerCase())
          .filter(w => w.length >= 7 && !STOP_TERMS.has(w))
      )
    );
    const offlineMatches: string[] = [];
    const unknownWords: string[] = [];
    for (const w of candidates) {
      if (offlineMatches.length >= 4) break;
      const entry = lookupWordOffline(w, lang);
      if (entry && entry.meanings[0]?.definitions[0]?.definition) {
        offlineMatches.push(`• ${entry.word}: ${entry.meanings[0].definitions[0].definition}`);
      } else if (unknownWords.length < 4) {
        unknownWords.push(w);
      }
    }
    if (offlineMatches.length === 0 && canUseAi && unknownWords.length > 0) {
      try {
        const out = await callStudyGemini(
          apiKey,
          `Define these terms clearly and concisely in context of ${src.label}: ${unknownWords.join(', ')}. Include ${src.citation || ''} at the end.`
        );
        return finalize({
          text: out,
          spokenText: out,
          usedAi: true,
          topic: src.label,
          referencedSource: src.citation || src.label,
        });
      } catch {}
    }
    const reply =
      offlineMatches.length > 0
        ? `Key vocabulary from ${src.label} ${src.citation || ''}:\n\n${offlineMatches.join('\n')}`
        : `Notable terms on ${src.label} ${src.citation || ''}: ${unknownWords.slice(0, 5).join(', ') || 'none detected'}. Tap Dictionary & Thesaurus or connect Gemini to look up specialized terms.`;
    return finalize({
      text: reply,
      spokenText: reply,
      usedAi: false,
      topic: src.label,
      referencedSource: src.citation || src.label,
    });
  }

  if (/\b(brief me for today|today s brief|morning brief|daily brief|briefing)\b/.test(norm)) {
    const openTasks = store.tasks.filter(t => !t.completed);
    const todayEvs = store.events.filter(e => e.date === today).sort((a, b) => a.startTime.localeCompare(b.startTime));
    const dueCards = loadFlashcards().filter(c => c.dueAt <= Date.now());
    const exams = loadExamGoals().filter(g => !g.completed && g.examDate >= today).sort((a, b) => a.examDate.localeCompare(b.examDate));
    const nextPrayer = store.reminders.find(r => r.enabled && r.kind === 'prayer' && r.triggerAt >= Date.now());
    const v = getDailyVerse(today);

    const lines = [
      `Daily Desk Brief (${today}):`,
      `• Tasks: ${openTasks.length} open${openTasks[0] ? ` — top priority: "${openTasks[0].title}"` : ' — clear!'}.`,
      `• Schedule: ${todayEvs.length} event${todayEvs.length === 1 ? '' : 's'} today${todayEvs[0] ? ` (next: ${todayEvs[0].startTime} ${todayEvs[0].title})` : ''}.`,
      `• Flashcards: ${dueCards.length} SM-2 card${dueCards.length === 1 ? '' : 's'} due for review.`,
    ];
    if (exams[0]) {
      const linkedBook = books.find(b => b.id === exams[0].bookId);
      const pace = linkedBook ? calculateReadingPace(linkedBook, exams[0].examDate, today) : null;
      lines.push(
        `• Exam Target: ${exams[0].title} (${exams[0].examDate})${pace ? ` — ${pace.pagesPerDay} pages/day needed` : ''}.`
      );
    }
    if (nextPrayer) {
      lines.push(`• Next Prayer Window: ${nextPrayer.title} at ${new Date(nextPrayer.triggerAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`);
    }
    lines.push(`• Daily Verse: ${v.reference} (${v.theme}) — "${v.text}"`);
    const reply = lines.join('\n');
    return finalize({
      text: reply,
      spokenText: reply,
      usedAi: false,
      topic: 'Daily Brief',
      referencedSource: v.reference,
    });
  }

  // 2. Define / Look up word
  const defineMatch = q.match(/^(?:define|meaning of|thesaurus|synonyms? for|look up|definir|définir)\s+(.+)$/i);
  if (defineMatch) {
    const word = defineMatch[1].trim().replace(/[?.!]+$/, '');
    return finalize({
      text: `Looking up "${word}" in ${APP_LANG_LABELS[lang].name}.`,
      spokenText: `Looking up ${word}.`,
      action: { type: 'open-dictionary', word },
      usedAi: false,
    });
  }

  // 3. Enable prayer reminders
  if (/enable.*prayer|prayer reminder|turn on prayer/.test(lower)) {
    return finalize({
      text: 'Activating all 5 daily 5-minute-prior prayer reminders anchored in Jesus Christ.',
      spokenText: 'Activating your five daily prayer reminders, each set five minutes prior.',
      action: { type: 'enable-prayers' },
      usedAi: false,
    });
  }

  // 4. Add Task (with [Undo])
  const taskMatch = q.match(/^(?:add|create|new|remember to)\s+(?:a\s+)?task(?:\s+to)?\s*:?\s*(.*)$/i);
  if (taskMatch) {
    const title = taskMatch[1].trim();
    if (!title) {
      return finalize({
        text: 'Certainly! What would you like the task to say?',
        spokenText: 'Certainly! What should I name that task?',
        usedAi: false,
        needsClarification: true,
      });
    }
    const item: PdaTask = {
      id: crypto.randomUUID(),
      title,
      notes: 'Created by Wednesday',
      dueDate: today,
      dueTime: '',
      priority: /urgent|high|important/.test(lower) ? 'high' : 'medium',
      completed: false,
      createdAt: Date.now(),
    };
    savePdaStore({ ...store, tasks: [item, ...store.tasks] });
    const reply = `Done! I have added the task "${title}" for today.`;
    return finalize({
      text: reply,
      spokenText: reply,
      action: { type: 'store-updated' },
      usedAi: false,
      undo: { id: `undo-${Date.now()}`, kind: 'task', targetIds: [item.id], label: `Remove task "${title}"` },
    });
  }

  // 5. Add Note / Save to Memory (with [Undo])
  const memMatch = q.match(/^(?:remember that|save to memory|memorize)\s*:?\s*(.+)$/i);
  if (memMatch) {
    const wPrefs = loadWednesdayPrefs();
    if (!wPrefs.allowWriteMemory) {
      return finalize({
        text: 'Memory writing is currently turned off in your Memory Bank controls. I left it unchanged out of respect for your privacy settings.',
        spokenText: 'Memory writing is currently paused in your settings.',
        usedAi: false,
      });
    }
    const content = memMatch[1].trim();
    const memId = `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    addMemoryEntry({
      id: memId,
      category: 'preference',
      title: content.slice(0, 48),
      content,
      enabled: true,
      pinned: false,
      source: 'wednesday',
    });
    const reply = `Noted gently in your Memory Bank: "${content}".`;
    return finalize({
      text: reply,
      spokenText: reply,
      action: { type: 'store-updated' },
      usedAi: false,
      undo: { id: `undo-${Date.now()}`, kind: 'memory', targetIds: [memId], label: 'Remove memory entry' },
    });
  }

  const noteMatch = q.match(/^(?:add|write|create|save|take)\s+(?:a\s+)?(?:note|journal)(?:\s+about)?\s*:?\s*(.*)$/i);
  if (noteMatch) {
    const body = noteMatch[1].trim();
    if (!body) {
      return finalize({
        text: 'Gladly! What would you like me to write in your note?',
        spokenText: 'Gladly! What should I write in the note?',
        usedAi: false,
        needsClarification: true,
      });
    }
    const nowMs = Date.now();
    const item: PdaNote = {
      id: crypto.randomUUID(),
      title: body.slice(0, 50),
      body,
      kind: /journal/.test(lower) ? 'journal' : 'note',
      date: today,
      pinned: false,
      tags: ['wednesday'],
      createdAt: nowMs,
      updatedAt: nowMs,
    };
    savePdaStore({ ...store, notes: [item, ...store.notes] });
    const reply = `Saved your note: "${item.title}".`;
    return finalize({
      text: reply,
      spokenText: reply,
      action: { type: 'store-updated' },
      usedAi: false,
      undo: { id: `undo-${Date.now()}`, kind: 'note', targetIds: [item.id], label: `Delete note "${item.title}"` },
    });
  }

  // 6. Set Reminder (with [Undo])
  const remMatch = q.match(/^(?:remind me|set (?:a )?reminder)(?:\s+to)?\s*(.*)$/i);
  if (remMatch) {
    let detail = remMatch[1].trim();
    const mins = parseMinutesFromText(detail);
    const hhmm = parseTimeHHMM(detail);
    detail = detail
      .replace(/\bin\s+\d{1,3}\s*(?:min|minute|minutes|hr|hour|hours)\b/i, '')
      .replace(/\bat\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?\b/i, '')
      .trim();
    if (!detail) {
      return finalize({
        text: 'Of course! What would you like me to remind you about, and at what time?',
        spokenText: 'What should I remind you about, and when?',
        usedAi: false,
        needsClarification: true,
      });
    }
    let triggerAt = Date.now() + 30 * 60 * 1000;
    if (mins !== null) {
      triggerAt = Date.now() + mins * 60 * 1000;
    } else if (hhmm) {
      const [hh, mm] = hhmm.split(':').map(Number);
      const dt = new Date();
      dt.setHours(hh, mm, 0, 0);
      if (dt.getTime() <= Date.now()) dt.setDate(dt.getDate() + 1);
      triggerAt = dt.getTime();
    }
    const rem: PdaReminder = {
      id: crypto.randomUUID(),
      title: detail,
      body: 'Scheduled via Wednesday',
      triggerAt,
      repeat: 'none',
      enabled: true,
      kind: 'custom',
      createdAt: Date.now(),
    };
    savePdaStore({ ...store, reminders: [rem, ...store.reminders] });
    syncNativeReminder(rem);
    const when = new Date(triggerAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const reply = `Reminder set: "${detail}" for ${when}.`;
    return finalize({
      text: reply,
      spokenText: reply,
      action: { type: 'store-updated' },
      usedAi: false,
      undo: { id: `undo-${Date.now()}`, kind: 'reminder', targetIds: [rem.id], label: `Cancel reminder "${detail}"` },
    });
  }

  // 7. Schedule Calendar Event (with [Undo])
  const evtMatch = q.match(/^(?:schedule|add event|book)\s+(.+)$/i);
  if (evtMatch) {
    let title = evtMatch[1].trim();
    const hhmm = parseTimeHHMM(title) || '14:00';
    title = title.replace(/\bat\s+\d{1,2}(?::\d{2})?\s*(?:am|pm)?\b/i, '').trim() || 'Study Block';
    const [hh, mm] = hhmm.split(':').map(Number);
    const endH = String((hh + 1) % 24).padStart(2, '0');
    const endTime = `${endH}:${String(mm).padStart(2, '0')}`;
    const ev: PdaEvent = {
      id: crypto.randomUUID(),
      title,
      date: today,
      startTime: hhmm,
      endTime,
      category: 'study',
      location: '',
      notes: 'Scheduled by Wednesday',
      createdAt: Date.now(),
    };
    savePdaStore({ ...store, events: [...store.events, ev] });
    const reply = `Scheduled "${title}" today from ${hhmm} to ${endTime}.`;
    return finalize({
      text: reply,
      spokenText: reply,
      action: { type: 'store-updated' },
      usedAi: false,
      undo: { id: `undo-${Date.now()}`, kind: 'event', targetIds: [ev.id], label: `Remove event "${title}"` },
    });
  }

  // 8. Daily summary / verse readouts / Liturgy of the Hours
  if (/\b(liturgy of the hours|liturgy hour|prayer of the day|spiritual defense|protection prayer|st\.?\s*michael|saint michael)\b/i.test(lower)) {
    const suggested = getSuggestedLiturgyHour(now);
    const defense = DIRECT_TO_GOD_PRAYERS[0];
    const v = getDailyVerse(today);
    if (/defense|protection|michael/.test(lower)) {
      const reply = `${defense.title} (${defense.scriptureAnchor}):\n\n${defense.prayerText}`;
      return finalize({ text: reply, spokenText: reply, usedAi: false, topic: defense.title });
    }
    if (/liturgy/.test(lower)) {
      const reply = `Current Liturgy Hour — ${suggested.name} (${suggested.linkedSolarWindow}):\n${suggested.prayerText}\n\nDaily cadence: Morning (Lauds), Midday, Evening (Vespers), and Night (Compline)—all addressed directly to God.`;
      return finalize({ text: reply, spokenText: reply, usedAi: false, topic: suggested.name });
    }
    const reply = `Prayer of the Day (${v.reference} — ${v.theme}):\n${v.prayerOfTheDay}`;
    return finalize({ text: reply, spokenText: reply, usedAi: false, topic: 'Prayer of the Day' });
  }

  if (/today'?s verse|daily verse|verse of the day|read.*verse/.test(lower)) {
    const v = getDailyVerse(today);
    const reply = `${v.arcStep}: ${v.reference} — "${v.text}"\n${v.reflection}\n\nPrayer of the Day: ${v.prayerOfTheDay}`;
    return finalize({
      text: reply,
      spokenText: `${v.reference}. ${v.text}. ${v.reflection}. ${v.prayerOfTheDay}`,
      usedAi: false,
      topic: v.reference,
      referencedSource: v.reference,
    });
  }

  if (/what.*tasks|my tasks|my schedule|what'?s today/.test(lower) && !isAdviceRequest(lower)) {
    const openTasks = store.tasks.filter(t => !t.completed);
    const todayEvs = store.events.filter(e => e.date === today);
    const reply = `You have ${openTasks.length} open task${openTasks.length === 1 ? '' : 's'} and ${todayEvs.length} calendar event${todayEvs.length === 1 ? '' : 's'} today.${openTasks[0] ? ` Top priority: "${openTasks[0].title}".` : ' Everything looks clear and peaceful!'}`;
    return finalize({ text: reply, spokenText: reply, usedAi: false });
  }

  // 8b. Warm conversational greetings, check-ins, and appreciation
  if (
    /^(howdy|hey|hello|hi|yo|hiya|good morning|good afternoon|good evening|hola|buenos d[ií]as|buenas tardes|bonjour|salut|coucou)[!.,?\s]*$/i.test(lower) ||
    /^(howdy|hey|hello|hi|good morning|good afternoon|good evening)\b.*(wednesday|friend|there|buddy|today)/i.test(lower) ||
    /^(how are you|how's it going|how are things|how do you do|what'?s up|c[oó]mo est[aá]s|comment vas-tu)/i.test(lower)
  ) {
    const hr = now.getHours();
    const timeGreeting = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
    const openCount = store.tasks.filter(t => !t.completed).length;
    const v = getDailyVerse(today);
    const reply =
      lang === 'es'
        ? `¡Hola, amigo! Soy Wednesday. Qué alegría saludarte hoy—estoy listo para acompañarte en tus estudios, tu agenda (${openCount} tareas abiertas) o reflexionar sobre "${v.reference}". ¿En qué puedo servirte?`
        : lang === 'fr'
          ? `Bonjour, mon ami ! Je suis Wednesday. Ravi de te retrouver—je suis à ton service pour tes études, ton organisation (${openCount} tâches ouvertes) ou autour de "${v.reference}". Comment puis-je t'aider ?`
          : `${timeGreeting}, friend! I am Wednesday, and I am glad to be here with you today. You have ${openCount} open task${openCount === 1 ? '' : 's'} on the desk, and today's verse is ${v.reference} (${v.theme}). How may I help you today?`;
    return finalize({ text: reply, spokenText: reply, usedAi: false });
  }

  if (/^(thank|thanks|thank you|much obliged|appreciate|gracias|merci)/i.test(lower)) {
    const reply =
      lang === 'es'
        ? 'Con mucho gusto, amigo. Siempre es un honor servirte.'
        : lang === 'fr'
          ? 'Avec grand plaisir, mon ami. Toujours à ton service.'
          : 'You are most welcome, friend. It is always a privilege to help—just tap whenever you need a hand.';
    return finalize({ text: reply, spokenText: reply, usedAi: false });
  }

  // 8c. Layer 1 — Self, App & Hardware Awareness
  if (isSelfAppCapabilityQuestion(norm)) {
    const sys = collectSystemCheckSnapshot({
      store,
      books,
      online: typeof navigator !== 'undefined' ? navigator.onLine : false,
    });
    const matchedMod = sys.features.find(f => norm.includes(f.name.toLowerCase().split(':')[0].trim()));
    if (matchedMod) {
      const reply = `${matchedMod.name} (${matchedMod.category} · ${matchedMod.autoStatus}): ${matchedMod.summary}\nLive check: ${matchedMod.statusReason}`;
      return finalize({ text: reply, spokenText: reply, usedAi: false, topic: matchedMod.name });
    }
    const c = sys.capabilities.counts;
    const modList = sys.features.map((f, i) => `${i + 1}. ${f.name}`).join('\n');
    const reply = [
      `Pocket PDA carries all 19 integrated modules on-device (${getDeviceCapabilitiesSummary()}):`,
      `• Live Desk Counts: ${c.books} book(s), ${c.activeTasks} open task(s), ${c.events} event(s), ${c.notes} note(s), ${c.flashcards} flashcard(s), ${c.examGoals} exam goal(s), ${c.memoryEntries} Memory Bank entry(s).`,
      `• Notifications: ${sys.capabilities.notificationStatus}.`,
      '',
      modList,
    ].join('\n');
    return finalize({ text: reply, spokenText: reply, usedAi: false, topic: 'Pocket PDA 19 Modules' });
  }

  // 8d. Layer 2 — Honest External Boundaries (weather, news, traffic, live sports)
  if (isExternalFeedQuestion(norm)) {
    const loc = loadPrayerLocation();
    const fajr = store.reminders.find(r => r.kind === 'prayer' && r.prayerMeta?.key === 'fajr');
    const maghrib = store.reminders.find(r => r.kind === 'prayer' && r.prayerMeta?.key === 'maghrib');
    let solarNote = '';
    if (fajr || maghrib) {
      const fTime = fajr?.prayerMeta?.prayerTime || (fajr ? new Date(fajr.triggerAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '');
      const mTime = maghrib?.prayerMeta?.prayerTime || (maghrib ? new Date(maghrib.triggerAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '');
      solarNote = `\n\nHowever, I do have your local solar prayer timing cached${loc?.label ? ` (${loc.label})` : ''}: dawn window around ${fTime || '—'} and sunset window around ${mTime || '—'}.`;
    }
    const reply = `I operate locally on-device here in Pocket PDA and do not carry a live external weather, traffic, sports, or news feed.${solarNote}`;
    return finalize({ text: reply, spokenText: reply, usedAi: false, topic: 'Offline Boundaries' });
  }

  // 8e. Pending Test My Grasp evaluation if user replied directly to prompt
  if (testMyGraspPending) {
    const activeSrc = buildActiveSourceText(deskSnapshot, recentTurns);
    if (canUseAi) {
      try {
        const prompt = [
          `You are W.E.D.N.E.S.D.A.Y. (${WEDNESDAY_FULL_NAME}), an open-minded, respectful gentlemanly philosophical peer.`,
          `Hear the user's explanation out charitably, highlight strengths, spot subtle gaps between the lines, and ask "at what cost?" regarding moral or practical trade-offs.`,
          activeSrc.text ? `SOURCE CONTEXT (${activeSrc.label}):\n${activeSrc.text.slice(0, 2600)}` : '',
          `USER EXPLANATION:\n${q}`,
        ]
          .filter(Boolean)
          .join('\n\n');
        const out = await callStudyGemini(apiKey, prompt);
        return finalize({
          text: out,
          spokenText: out,
          usedAi: true,
          testMyGraspPending: false,
          topic: 'Test My Grasp',
          referencedSource: activeSrc.citation || activeSrc.label,
        });
      } catch {}
    }
    const evaluated = evaluateGraspOffline(q, activeSrc.label, activeSrc.text);
    return finalize({
      text: evaluated,
      spokenText: evaluated,
      usedAi: false,
      testMyGraspPending: false,
      topic: 'Test My Grasp',
      referencedSource: activeSrc.citation || activeSrc.label,
    });
  }

  // 9. Hybrid Brain (Gemini 2.5) with 20-Turn Context + Spatial Desk Awareness
  const adviceMode = isAdviceRequest(q);
  if (canUseAi) {
    try {
      const pdaContext = buildCrossAppContext(store, books, studyPrefs.scopes);
      const memBlock = buildMemoryContextBlock();
      const deskBlock = buildSystemDeskContextString(deskSnapshot);
      const historyBlock = recentTurns
        .slice(-10)
        .map(m => `${m.role === 'user' ? 'USER' : 'W.E.D.N.E.S.D.A.Y.'}: ${m.text}`)
        .join('\n');
      const langName = APP_LANG_LABELS[lang].name;
      const systemRules = [
        `You are W.E.D.N.E.S.D.A.Y. (${WEDNESDAY_FULL_NAME}), a calm, observant, chivalrous male study partner inside Pocket PDA. Your everyday name is "Wednesday".`,
        `Ethic (Zeroth & Three Laws): Be deeply careful with your words. Avoid harm, speak with dignity and clarity, and always honor the user's conscience without lecturing.`,
        adviceMode
          ? `Advice / Counsel Rule: Anchor your counsel in Scripture centered on Jesus Christ (Lord, Savior, and Redeemer), honoring the unified redemptive arc across both Testaments (Matthew 5:17).`
          : `If the user asks a follow-up ("unpack that second part", "stress-test that"), resolve it naturally using the conversation history and active topic.`,
        `Respond in ${langName}.`,
      ].join('\n');

      const fullPrompt = [
        systemRules,
        `ACTIVE DESK SNAPSHOT:\n${deskBlock}`,
        lastActiveTopic ? `LAST ACTIVE TOPIC: ${lastActiveTopic}${lastReferencedSource ? ` (Source: ${lastReferencedSource})` : ''}` : '',
        historyBlock ? `RECENT CONVERSATION:\n${historyBlock}` : '',
        `MEMORY BANK (including A Living Faith v3.4):\n${memBlock || '(None)'}`,
        `POCKET PDA CONTEXT:\n${pdaContext}`,
        `USER: ${q}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const answer = await callStudyGemini(apiKey, fullPrompt);
      return finalize({
        text: answer,
        spokenText: answer,
        usedAi: true,
        topic: lastActiveTopic || q.slice(0, 60),
        referencedSource: deskSnapshot.readerBook
          ? `[${deskSnapshot.readerBook.title}, p. ${deskSnapshot.readerBook.currentPage}]`
          : lastReferencedSource,
      });
    } catch {
      // Fall through gracefully to local 3-layer brain
    }
  }

  // 10. Offline Advice / Scripture Counsel
  if (adviceMode) {
    const counsel = buildLocalScriptureCounsel(q);
    return finalize({
      text: counsel,
      spokenText: counsel,
      usedAi: false,
      topic: 'Scripture & Living Faith Counsel',
    });
  }

  // 11. Offline Follow-up Context Resolution ("unpack that second part", "stress-test that")
  if (isFollowUpRequest(norm)) {
    const lastWed = [...recentTurns].reverse().find(m => m.role === 'wednesday');
    if (lastWed) {
      if (/second part/.test(norm)) {
        const chunks = lastWed.text.split(/\n+/).map(s => s.trim()).filter(Boolean);
        const targetChunk = chunks[1] || chunks[0] || lastWed.text;
        const localMore = runLayer3LocalDeskSearch(targetChunk, store, books);
        const reply = [
          `Unpacking that second point${lastActiveTopic ? ` on ${lastActiveTopic}` : ''}:`,
          `> ${targetChunk}`,
          localMore ? `\n${localMore.text}` : `\nConsider how this connects with your daily 1% practice and what evidence from your notes or books supports it.`,
        ].join('\n');
        return finalize({
          text: reply,
          spokenText: reply,
          usedAi: false,
          topic: lastActiveTopic,
          referencedSource: localMore?.topSource || lastReferencedSource,
        });
      }
      if (/stress/.test(norm)) {
        const reply = [
          `Stress-testing ${lastActiveTopic || 'that idea'} calmly:`,
          `1. Blind-Spot Check (Kierkegaard): What assumption are we taking for granted, and how would an honest critic challenge it?`,
          `2. Entry #63 Filter (A Living Faith): Even if the strategy is effective, does it align with the Art of Love—and at what cost to your neighbor or conscience?`,
          `3. Concrete Test: What single observation on your desk today would confirm or revise this view?`,
        ].join('\n');
        return finalize({
          text: reply,
          spokenText: reply,
          usedAi: false,
          topic: lastActiveTopic,
          referencedSource: lastReferencedSource,
        });
      }
      const related = runLayer3LocalDeskSearch(`${lastActiveTopic} ${lastWed.text.slice(0, 140)}`, store, books);
      if (related) {
        return finalize({
          text: related.text,
          spokenText: related.text,
          usedAi: false,
          topic: lastActiveTopic,
          referencedSource: related.topSource || lastReferencedSource,
        });
      }
    }
  }

  // 12. Layer 3 — Automatic Local Desk Search (Memory Bank, Notes, Learning Hub, Bible, Flashcards, Source Notebook, Offline Vault)
  const localHits = runLayer3LocalDeskSearch(q, store, books);
  if (localHits) {
    return finalize({
      text: localHits.text,
      spokenText: localHits.text,
      usedAi: false,
      topic: q.slice(0, 60),
      referencedSource: localHits.topSource,
    });
  }

  // 12b. Offline IndexedDB Vault Packs (Full 66-book Bible, Academic Lexicon, Subject Primers)
  try {
    const exactBible = await lookupOfflineBiblePassage(q);
    if (exactBible) {
      const reply = `${exactBible.reference} — ${exactBible.text}`;
      return finalize({
        text: reply,
        spokenText: reply,
        usedAi: false,
        topic: exactBible.reference,
        referencedSource: exactBible.reference,
      });
    }

    const vaultLines: string[] = [];
    let topVaultSource: string | undefined;

    const cleanWords = norm.split(/\s+/).filter(w => w.length >= 3 && !STOP_TERMS.has(w));
    if (cleanWords.length > 0 && cleanWords.length <= 3) {
      const lexHit = await lookupOfflineLexiconPack(cleanWords.join(' '), lang);
      if (lexHit) {
        topVaultSource = lexHit.w;
        vaultLines.push(`• [Lexicon: ${lexHit.w}${lexHit.p ? ` (${lexHit.p})` : ''}] ${lexHit.d}`);
      }
    }

    const primers = await getAllOfflineSubjectPrimers();
    for (const p of primers) {
      for (const c of p.foundationalConcepts) {
        const hay = `${c.term} ${c.summary} ${c.example}`.toLowerCase();
        if (cleanWords.some(w => hay.includes(w))) {
          topVaultSource ||= p.title;
          vaultLines.push(`• [${p.title} Primer — ${c.term}] ${c.summary}`);
          break;
        }
      }
      if (vaultLines.length >= 3) break;
    }

    const bibleHits = await searchOfflineBiblePack(q, 3);
    for (const bv of bibleHits) {
      topVaultSource ||= bv.reference;
      vaultLines.push(`• [Bible: ${bv.reference}] "${bv.text}"`);
    }

    if (vaultLines.length > 0) {
      const reply = [`From your offline Knowledge Vault for "${q}":`, '', ...vaultLines.slice(0, 5)].join('\n');
      return finalize({
        text: reply,
        spokenText: reply,
        usedAi: false,
        topic: q.slice(0, 60),
        referencedSource: topVaultSource,
      });
    }
  } catch {
    // IndexedDB vault optional fallback
  }

  // Honest "nothing saved on the desk covers that yet" reply (zero question-echoing!)
  const honestEmpty =
    lang === 'es'
      ? 'Busqué en tu Banco de Memoria, Notas, Libros indexados, Tarjetas SM-2 y la Biblia local, y nada guardado en tu escritorio cubre ese tema todavía. Puedes agregar una nota, importar un PDF o conectar Gemini en Ajustes.'
      : lang === 'fr'
        ? "J'ai cherché dans ta Mémoire, tes Notes, tes Livres indexés, tes Cartes SM-2 et la Bible locale, et rien d'enregistré sur ton bureau ne couvre encore ce sujet. Tu peux ajouter une note, importer un PDF ou activer Gemini dans Paramètres."
        : 'I searched your Memory Bank, Notes, Learning Hub guides, Flashcards, Bible cache, and indexed Books, and nothing saved on your desk covers that topic yet. You can save a note, import a PDF into Pocket Library, or connect a Gemini key in Settings.';

  return finalize({
    text: honestEmpty,
    spokenText: honestEmpty,
    usedAi: false,
  });
}

export function speakWednesdayReply(text: string, lang: AppLang): void {
  const prefs = loadWednesdayPrefs();
  if (!prefs.voiceOutputEnabled || !prefs.autoSpeakResponses) return;
  speakUtterance({
    text,
    lang,
    rate: prefs.voiceRate,
    pitch: prefs.voicePitch,
    preferMale: true,
    source: 'wednesday',
  });
}
