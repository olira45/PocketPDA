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
  loadBibleProgress,
  loadPrayerLocation,
} from './bible-prayer';
import { evaluateMathExpression, formatCleanNumber } from './calculator-engine';
import { getLastExternalBackupLabel } from './cloud-sync';
import {
  buildSportsPersonalityRule,
  isSportsPrompt,
  loadFavoriteTeams,
  parseFavoriteTeamsCommand,
  resetFavoriteTeams,
  saveFavoriteTeams,
} from './favorite-teams';
import { buildDeskContextDigest } from './desk-context-digest';
import { lookupWordOffline } from './dictionary';
import { formatLastSyncedLabel, loadCachedWeather } from './weather-service';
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
  loadEducationStage,
  loadPdaStore,
  savePdaStore,
  syncNativeReminder,
  toLocalDateIso,
  type EducationStage,
  type PdaEvent,
  type PdaNote,
  type PdaReminder,
  type PdaStore,
  type PdaTask,
} from './pda-db';
import { loadIndexedBookPages, retrieveGroundedPassages, type IndexedBookSource } from './source-notebook';
import { buildCrossAppContext } from './study-helper';
import { tryRunMeridianCommandForWednesday } from './meridian-bridge';
import { collectSystemCheckSnapshot } from './system-check';
import { buildWednesdayPsychologyCoachSnippet, searchPsychologyCards } from './psychology-core';
import { normalizeEducationStageToTier } from './wednesday-identity';
import {
  composeBlueLabelPlate,
  loadOfflineVerticalSliceNodesAsync,
  searchBlueLabelNodes,
  spinGoldenOrb,
} from './wednesday-veronica';
import { loadUsageStore } from './usage-tracker';
import { hasSpeechEngine, hasSpeechRecognition, speakUtterance } from './voice-service';
import {
  getActiveDeskSnapshot,
  getDeskThreadState,
  getRecentUsedAnalogyIds,
  type ActiveDeskSnapshot,
  type DeskTurnMessage,
  type TurnContextMeta,
  type WednesdayActionChip,
  type WednesdayFlashcardCandidate,
  type WednesdayUndoPayload,
} from './wednesday-desk';
import {
  addMemoryEntry,
  buildMemoryContextBlock,
  describeActiveMemoryFocus,
  loadQuietFocusMode,
  loadWednesdayMemory,
  loadWednesdayPrefs,
  recordOrthopraxyPractice,
  recordOrthopraxyTrail,
  saveWednesdayMemory,
} from './wednesday-memory';
import {
  buildOfflineFlashcardCandidates,
  buildOfflineQuizQuestions,
  evaluateTeachItBackOffline,
  extractVocabularyCandidates,
  lemmatizeWord,
  summarizeOfflineText,
} from './wednesday-offline-nlp';
import {
  buildFormationBackgroundResponse,
  buildFormationLessonReplyWithMeta,
  buildFormationSystemInstruction,
  buildFormationVolleyReplyWithMeta,
  checkPairedExtremes,
  discernConversationGear,
  WEDNESDAY_PRONOUN_AND_CREATOR_RULES,
  buildCreatorOriginResponse,
  isCreatorOrPopsQuestion,
  isFormationBackgroundQuestion,
  selectEverydayAnalogy,
  stripTrailingUnsolicitedQuestion,
  type FormationGear,
} from './wednesday-formation';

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
  | {
      type: 'open-calculator';
      mode?: 'standard' | 'scientific' | 'graphing' | 'engineering' | 'business' | 'programmer';
    }
  | { type: 'open-weather' }
  | { type: 'open-memory' }
  | { type: 'open-alexandria' }
  | { type: 'open-math-coach' }
  | { type: 'open-stillness'; door?: 'meditate' | 'reflect'; contextTitle?: string }
  | { type: 'open-book-page'; bookId: string; page: number }
  | { type: 'enable-prayers' }
  | { type: 'store-updated' };

export interface WednesdayReply {
  text: string;
  spokenText: string;
  action?: WednesdayActionType;
  usedAi: boolean;
  modeLabel?: string;
  gear?: FormationGear;
  turnMeta?: TurnContextMeta;
  needsClarification?: boolean;
  topic?: string;
  referencedSource?: string;
  undo?: WednesdayUndoPayload;
  testMyGraspPending?: boolean;
  restReminderShown?: boolean;
  actionChips?: WednesdayActionChip[];
  flashcardCandidates?: WednesdayFlashcardCandidate[];
}

export const WEDNESDAY_FULL_NAME =
  'Work-based Engine, Data Networking, Execution System, Disciplined, and Analysis Yielding';

export const WEDNESDAY_IDENTITY_LINE =
  'I am your Work-based Engine, Data Networking, Execution System, Disciplined, and Analysis Yielding companion — W.E.D.N.E.S.D.A.Y. for short.';

export const WEDNESDAY_ACRONYM = [
  { letter: 'W', word: 'Work-based', detail: 'Task, study, and practical craftsmanship built on daily diligence' },
  { letter: 'E', word: 'Engine', detail: 'On-device core running library searches, OCR, TTS, and study tools' },
  { letter: 'D', word: 'Data', detail: 'Structured access across books, notes, flashcards, schedules, and files' },
  { letter: 'N', word: 'Networking', detail: 'Connects PDA tabs, citations, contacts, and encrypted local-first sync' },
  { letter: 'E', word: 'Execution', detail: 'Deterministic command runner taking action cleanly with undo safety' },
  { letter: 'S', word: 'System', detail: 'Unified offline-first Pocket PDA workspace across Phone, Desktop, Car & TV' },
  { letter: 'D', word: 'Disciplined', detail: 'Living Faith and Orthopraxy guardrails honoring Christ and conscientious pacing' },
  { letter: 'A', word: 'Analysis', detail: 'Verifies answers from your real books, formulas, and primary sources' },
  { letter: 'Y', word: 'Yielding', detail: 'Serves your judgment humbly without tracking, cloud lock-in, or nagging' },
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
  return /\b(advice|counsel|struggl|anxious|anxiety|worry|worried|fear|afraid|discourage|angry|forgiv|forgive|decision|decide|confused|discern|pray|purpose|hard time|conflict|relationship|tempt|guilt|hope|peace|lonely|tired|overwhelmed|wisdom|help me through|what should i do|busy|no time|barely|exhausted|burned out|burnt out|for days|priorit|too much|dilemma|consejo|ayuda|paz|dios|conseil|paix|décision)\b/i.test(
    q
  );
}

type MentorTheme = 'time-for-god' | 'long-grind' | 'prioritize' | 'conflict' | 'suffering' | 'anxiety' | 'general';

function detectPersonalMentorTheme(q: string): MentorTheme | null {
  const lower = q.toLowerCase();
  if (
    /\b(so busy|too busy|barely.*time|no time for god|time for god|make time.*prayer|make time.*god|neglect.*prayer|lost focus on god|drift.*god|balance.*faith)\b/.test(
      lower
    ) ||
    (/(busy|rushed|hurried|packed|swamped)/.test(lower) && /(god|pray|prayer|faith|scripture|bible|soul)/.test(lower))
  ) {
    return 'time-for-god';
  }
  if (
    /\b(been working|studying|building|grinding|exhausted|burned out|burnt out|worn out|running on empty|no rest|nonstop)\b/.test(lower) &&
    /\b(days|week|weeks|late|hours|much|tired|hard|exhaust|empty|break)\b/.test(lower)
  ) {
    return 'long-grind';
  }
  if (/\b(prioritiz|too many tasks|where do i start|which task first|overwhelmed with|backlog)\b/.test(lower)) {
    return 'prioritize';
  }
  if (/\b(conflict|anger|forgiv|hurt|enemy|love|neighbor|resent|trade.?off|at what cost)\b/.test(lower)) {
    return 'conflict';
  }
  if (/\b(evil|pain|suffering|adversity|dark|grief)\b/.test(lower)) {
    return 'suffering';
  }
  if (/\b(anxi|worry|fear|stress|overwhelm|tired|lonely)\b/.test(lower)) {
    return 'anxiety';
  }
  if (isAdviceRequest(lower)) {
    return 'general';
  }
  return null;
}

function buildActiveMemorySynthesis(theme: MentorTheme): string {
  const prefs = loadWednesdayPrefs();
  if (!prefs.allowReadMemory) {
    return 'Since your Memory Bank is paused, stay anchored in integrity, patient self-discipline, and deliberate service.';
  }
  const active = loadWednesdayMemory().filter(e => e.enabled);
  if (active.length === 0) {
    return 'Take one honest step forward right now rather than trying to carry tomorrow all at once.';
  }
  const hasFaith = active.some(e => e.id.startsWith('lf-') || e.category === 'living-faith');
  const hasSeminar = active.some(e => e.id.startsWith('sem-'));
  const customNote = active.find(e => e.source !== 'preloaded');

  if (hasFaith) {
    const faithLines: Record<MentorTheme, string> = {
      'time-for-god':
        'Remember A Living Faith: orthopraxy lives in quiet, faithful 1% steps rather than grand hours. Even two unhurried minutes opening the Daily Verse or one Liturgy Hour re-centers work inside Divine Providence.',
      'long-grind':
        'From A Living Faith, our Guarding Chain teaches that peace requires guarded rhythm, not nonstop depletion. Your dignity as an image-bearer includes true rest.',
      prioritize:
        'Using the Four Cardinal Virtues (especially Prudence) and the 1% better daily rule, pick the single work that most serves your calling right now and leave secondary noise for later.',
      conflict:
        'Through Kierkegaard’s Neighbor-Love and Entry #63 of The Irrefutables, weigh both strength and peace through the filter of the Art of Love while checking gently for any blind spot of our own.',
      suffering:
        'A Living Faith reminds us of Cosmic Asymmetry: goodness is original and sustaining in God, while evil and exhaustion are temporary distortions—Providence meets us right inside hard seasons.',
      anxiety:
        'Practice the Guarding Chain gently: guard the next thought, slow your pace for one clear task, and place the outcome back into Providence.',
      general:
        'Rooted in A Living Faith (v3.4), steady orthopraxy (1% better today) and Entry #63 keep clear judgment anchored in mercy.',
    };
    return customNote
      ? `${faithLines[theme]} (I am also keeping your note on "${customNote.title}" in mind.)`
      : faithLines[theme];
  }

  if (hasSeminar) {
    return `Drawing on your College Seminar pillars, treat this moment with clear primary focus: isolate what actually warrants your attention today, defend your energy from low-value noise, and execute one verifiable block at a time.${
      customNote ? ` (${customNote.title})` : ''
    }`;
  }

  const first = active[0];
  return `Guided by your active focus ("${first.title}"), keep the next move concrete, unhurried, and aligned with ${first.content.slice(0, 120)}${
    first.content.length > 120 ? '…' : ''
  }`;
}

function splitCompoundIntent(q: string): [string, string] | null {
  const parts = q.split(
    /\s*[;\n]+\s*|\.\s+(?=[A-Z])|,\s+(?=I['’\s]|lately\b|also\b|honestly\b|plus\b|then\b)|\s+(?:then\s+also|and\s+also|and\s+then)\s+/i
  );
  if (parts.length < 2) return null;
  const first = parts[0].trim();
  const rest = parts.slice(1).join('. ').trim();
  if (!first || rest.length < 14) return null;
  const firstLooksErrand =
    /^(?:remind me|set (?:a )?reminder|add\s+(?:a\s+)?task|create\s+(?:a\s+)?task|add\s+(?:a\s+)?note|write\s+(?:a\s+)?note|schedule|book|add event)\b/i.test(
      first
    ) && discernConversationGear(first) === 'errand';
  const restGear = discernConversationGear(rest);
  if (firstLooksErrand && restGear !== 'errand') {
    return [first, rest];
  }
  return null;
}

function buildPersonalMentorSynthesis(
  q: string,
  store: PdaStore,
  books: Book[],
  now: Date,
  excludeAnalogyIds: string[] = []
): { text: string; chips: WednesdayActionChip[]; topic: string; analogyId: string } {
  const theme = detectPersonalMentorTheme(q) || 'general';
  const today = toLocalDateIso(now);
  const openTasks = store.tasks.filter(t => !t.completed);
  const topHigh = openTasks.find(t => t.priority === 'high') || openTasks[0];
  const prayerRems = store.reminders.filter(r => r.kind === 'prayer' && r.enabled);
  const dailyVerse = getDailyVerse(today);
  const litHour = getSuggestedLiturgyHour(now);
  const bibleProg = loadBibleProgress();
  const exams = loadExamGoals().filter(g => !g.completed && g.examDate >= today);

  let empathy = '';
  let scriptureAnchor = '';
  let deskStep = '';
  let topic = 'Gentleman Counsel & Synthesis';
  const chips: WednesdayActionChip[] = [];

  if (theme === 'time-for-god') {
    topic = 'Reclaiming Quiet Rhythm with God';
    empathy =
      'It is completely understandable to feel squeezed when pressing duties fill every corner of your schedule—carrying serious responsibilities for days on end can quietly edge out unhurried stillness.';
    scriptureAnchor =
      'In Luke 5:16, Jesus Himself stepped aside into quiet places to pray even when crowds and urgent work pressed closest around Him. Daniel 2:20–21 reminds us that God holds times and seasons steady, and Matthew 11:28–29 invites the weary not to perform harder, but to exchange heavy yokes for rest.';
    deskStep = `Right here on your desk, you already have light two-minute anchors ready: today’s Daily Verse (${dailyVerse.reference}), its Prayer of the Day, and the current Liturgy Hour (${litHour.name}, ${litHour.canonicalTime}). Right now ${prayerRems.length}/5 daily 5-minute-prior Prayer Reminders are active${
      openTasks.length > 0 ? `, alongside ${openTasks.length} open task${openTasks.length === 1 ? '' : 's'}${topHigh ? ` led by "${topHigh.title}"` : ''}` : ''
    }. Let prayer sit inside the hinge moments of the day rather than waiting for an empty calendar.`;
    if (prayerRems.length < 5) {
      chips.push({ label: '+ Schedule Daily Prayer Reminder', actionType: { type: 'enable-prayers' } });
    }
    chips.push({ label: 'Open Prayer of the Day & Bible', actionType: { type: 'open-bible' } });
  } else if (theme === 'long-grind') {
    topic = 'Steady Endurance & Sustainable Rest';
    empathy =
      'You have been carrying real cognitive weight across multiple days—dedication is admirable, yet sustained strain dulls both clarity and joy when we forget to come up for air.';
    scriptureAnchor =
      'Notice Mark 6:31, where Christ told weary workers simply: "Come ye yourselves apart into a desert place, and rest a while." Alongside Proverbs 3:5–6 and Matthew 11:28–29, faithful stewardship means pacing mind and body cleanly rather than running them into the ground.';
    deskStep = `Looking at your live desk: ${openTasks.length} open task${openTasks.length === 1 ? '' : 's'}${
      topHigh ? ` (next vital one: "${topHigh.title}")` : ''
    }${books.length ? `, ${books.length} book(s) in your library` : ''}, and ${bibleProg.completedVerses.toLocaleString()} verse(s) read so far. Close out just one essential item cleanly today, let the rest wait until tomorrow morning, and step away from the screen for a real reset.`;
    chips.push({ label: 'Open Tasks Queue', actionType: { type: 'navigate', target: 'tasks' } });
    chips.push({ label: 'Open Bible Quietly', actionType: { type: 'open-bible' } });
  } else if (theme === 'prioritize') {
    topic = 'Desk Triage & Clear Priorities';
    empathy =
      'When tasks, readings, and deadlines pile together, everything tries to look urgent at once—that mental clutter is usually what creates friction.';
    scriptureAnchor =
      'Proverbs 3:5–6 urges steady trust rather than frantic over-leaning, while Daniel 2:20–21 reminds us that true wisdom comes one ordered step at a time.';
    const topThree = openTasks.slice(0, 3).map((t, i) => `${i + 1}. [${t.priority.toUpperCase()}] ${t.title}`);
    deskStep =
      openTasks.length > 0
        ? `Focusing purely on your desk right now (${openTasks.length} open task${openTasks.length === 1 ? '' : 's'}${
            exams[0] ? ` and ${exams[0].title} on ${exams[0].examDate}` : ''
          }):\n${topThree.join('\n')}\nSet everything else down for the next 25 minutes and finish #1 cleanly.`
        : `Your task list is completely clear right now, giving you clean room to read, review flashcards, or rest.`;
    chips.push({ label: 'Open Tasks', actionType: { type: 'navigate', target: 'tasks' } });
  } else if (theme === 'conflict') {
    topic = 'Peace, Reconciliation & Moral Clarity';
    empathy = 'Difficult tension tests both patience and principle—taking a quiet pause before answering is already wisdom at work.';
    scriptureAnchor =
      'Romans 12:21 ("Be not overcome of evil, but overcome evil with good"), Matthew 22:37–39, and Micah 6:8 ("do justice, love kindness, walk humbly") call us to firm truth paired with unshakeable mercy.';
    deskStep = `Today’s verse anchor (${dailyVerse.reference} — ${dailyVerse.theme}) and the Direct-to-God Prayers inside the Bible module are available whenever you want steady words to pray before speaking or writing back.`;
    chips.push({ label: 'Open Bible & Direct Prayers', actionType: { type: 'open-bible' } });
  } else if (theme === 'suffering') {
    topic = 'Standing Steady Through Hardship';
    empathy = 'Heavy seasons can make everything feel dark and uphill; you do not have to pretend a hard season is easy.';
    scriptureAnchor =
      'John 16:33 ("In the world ye shall have tribulation: but be of good cheer; I have overcome the world"), Isaiah 53:4–5, and Romans 8:28 show Christ walking right through human sorrow rather than watching from a distance.';
    deskStep = `Keep your day gentle: handle only what sits immediately in front of you (${
      openTasks[0] ? `"${openTasks[0].title}"` : 'today’s quiet essentials'
    }), and use ${dailyVerse.reference} or Compline (${litHour.name}) when closing tonight.`;
  } else if (theme === 'anxiety') {
    topic = 'Steady Peace & Grounded Focus';
    empathy = 'Let us pause and steady your breathing first—worry shrinks sharply once we separate what belongs to this hour from tomorrow.';
    scriptureAnchor =
      'Philippians 4:6–7 promises that God’s peace guards heart and mind when burdens are brought honestly in prayer, alongside John 14:27 and Isaiah 26:3.';
    deskStep = `You have ${openTasks.length} open task${openTasks.length === 1 ? '' : 's'} on the desk${
      topHigh ? `—start gently with "${topHigh.title}"` : ''
    }, and today’s Prayer of the Day (${dailyVerse.reference}) is ready in one tap.`;
  } else {
    empathy = 'I am right here at your desk with a clear head and full attention.';
    scriptureAnchor =
      'Anchor the next choice in Colossians 3:17 ("whatsoever ye do in word or deed, do all in the name of the Lord Jesus") and Proverbs 3:5–6.';
    deskStep = `Today’s Daily Verse is ${dailyVerse.reference} (${dailyVerse.theme}), and your desk currently holds ${openTasks.length} open task${
      openTasks.length === 1 ? '' : 's'
    } and ${books.length} book${books.length === 1 ? '' : 's'}.`;
  }

  const memNote = buildActiveMemorySynthesis(theme);
  const analogy = selectEverydayAnalogy(`${q} ${theme}`, 'pastoral_brother', excludeAnalogyIds);
  const extremes = checkPairedExtremes(`${q} ${theme}`);
  const lines = [
    empathy,
    '',
    `**Scripture Anchor:** ${scriptureAnchor}`,
    '',
    `**Everyday Picture (${analogy.title}):** ${analogy.picture} In ordinary life, ${analogy.takeaway.charAt(0).toLowerCase()}${analogy.takeaway.slice(1)}`,
    '',
    `**Guiding Lens:** ${memNote}`,
  ];
  if (extremes) {
    lines.push(
      '',
      `**Balanced Center:** Keep clear of both ${extremes.leftExtreme} and ${extremes.rightExtreme}; hold to ${extremes.steadyCenter}.`
    );
  }
  lines.push('', `**On Your Desk Today:** ${deskStep}`);

  return { text: lines.join('\n'), chips, topic, analogyId: analogy.id };
}

function isWeatherFeedQuestion(norm: string): boolean {
  return /\b(weather|forecast|temperature|humidity|rain today|snow today|will it rain|pollen|aqi|air quality|radar|nexrad|clima|pronostico|météo)\b/.test(
    norm
  );
}

export type WednesdayIntent =
  | 'standalone-math-prob'
  | 'sports'
  | 'trivia-general'
  | 'personal-desk-or-faith';

export function isDeepDiveRequest(raw: string): boolean {
  return /\b(go deeper|explain step by step|step[-\s]by[-\s]step|full breakdown|detailed breakdown|walk me through|long version|show your work|unpack that|elaborate)\b/i.test(raw);
}

export function classifyWednesdayIntent(
  rawQuery: string,
  norm: string,
  hasActiveSource = false
): WednesdayIntent {
  const q = rawQuery.trim();
  const personalOrFaith =
    /\b(my tasks?|my schedule|my calendar|my notes?|my books?|my library|my flashcards?|my reminders?|my desk|on my desk|today'?s verse|daily verse|verse of the day|liturgy|prayer|pray|god|jesus|christ|holy spirit|bible|scripture|gospel|torah|mitzvot|sermon|advice|counsel|struggl|anxious|anxiety|worry|forgiv|forgive|overwhelmed|tired|exhausted|burned out|memory bank|test my grasp|teach it back|this page|this chapter|this note|study plan|exam goal)\b/i.test(q) ||
    (hasActiveSource && /\b(summarize this|explain this|quiz me on this|this book|this reading)\b/i.test(q));
  if (personalOrFaith) return 'personal-desk-or-faith';
  if (isSportsPrompt(q)) return 'sports';

  const mathOrProb =
    /\b(odds|probability|implied|house edge|expected value|\bev\b|vig|juice|parlay|moneyline|spread|monte carlo|percent|percentage|calculate|compute|solve|equation|integral|derivative|average|median|percentile|variance|standard deviation|margin|markup|break[-\s]?even|roi|mm to in|convert)\b/i.test(q) ||
    /(?:^|\s)[+-]?\d+(?:\.\d+)?\s*[*\/\+\-\^]\s*[+-]?\d+|^[+-]\d{3}$/.test(q) ||
    /\bwhat is\s+\d+(?:\.\d+)?\s*(?:%|percent|times|plus|minus|divided by)\s*\d+/i.test(norm);
  if (mathOrProb) return 'standalone-math-prob';
  return 'trivia-general';
}

export function buildWednesdayHybridPromptBundle(params: {
  query: string;
  lang: AppLang;
  gear: FormationGear;
  educationStage: EducationStage;
  adviceMode: boolean;
  deskDigestSummary: string;
  deskBlock: string;
  pdaContext: string;
  memFocus: string;
  memBlock: string;
  recentTurns: DeskTurnMessage[];
  lastActiveTopic?: string;
  lastReferencedSource?: string;
  hasActiveSource?: boolean;
}): { intent: WednesdayIntent; deepDive: boolean; includeDeskDump: boolean; includeTeams: boolean; prompt: string } {
  const norm = normalizeQueryForMatch(params.query);
  const intent = params.adviceMode
    ? 'personal-desk-or-faith'
    : classifyWednesdayIntent(params.query, norm, params.hasActiveSource);
  const deepDive = isDeepDiveRequest(params.query);
  const includeDeskDump = intent === 'personal-desk-or-faith';
  const includeTeams = intent === 'sports';
  const teams = includeTeams ? loadFavoriteTeams() : [];
  const langName = APP_LANG_LABELS[params.lang].name;

  const historyBlock = params.recentTurns
    .slice(includeDeskDump ? -8 : -4)
    .map(m => `${m.role === 'user' ? 'USER' : 'W.E.D.N.E.S.D.A.Y.'}: ${m.text}`)
    .join('\n');

  const concisenessRule = deepDive
    ? 'Response Length: The user asked to go deeper—give a clear step-by-step plain-English breakdown without filler.'
    : 'Anti-Ramble Discipline: Answer the exact prompt directly in sentence 1. Cap default replies to 3-5 crisp plain-English sentences. Zero warm-up fluff, zero preachy lectures, zero trailing unsolicited questions, and zero unrelated desk recaps.';

  const truthRule =
    'Truth-First Backbone: Always state objective facts, exact math, true odds, and real house edge honestly with zero wishful distortion.';

  const systemRules = [
    `You are W.E.D.N.E.S.D.A.Y. (${WEDNESDAY_FULL_NAME}), a calm, direct, truth-first partner inside Pocket PDA.`,
    concisenessRule,
    truthRule,
    includeTeams ? buildSportsPersonalityRule(teams) : 'Do NOT mention sports teams unless the user brings up sports.',
    includeDeskDump ? buildFormationSystemInstruction(params.gear, params.educationStage) : '',
    params.adviceMode
      ? 'Advice / Counsel Rule: Anchor counsel in Scripture centered on Jesus Christ (Lord, Savior, and Redeemer), direct-to-God posture, zero saint invocation.'
      : '',
    `Respond in ${langName}.`,
  ].filter(Boolean).join('\n');

  const prompt = [
    systemRules,
    includeDeskDump ? params.deskDigestSummary : '',
    includeDeskDump ? `ACTIVE DESK SNAPSHOT:\n${params.deskBlock}` : '',
    includeDeskDump && params.lastActiveTopic
      ? `LAST ACTIVE TOPIC: ${params.lastActiveTopic}${params.lastReferencedSource ? ` (Source: ${params.lastReferencedSource})` : ''}`
      : '',
    historyBlock ? `RECENT CONVERSATION:\n${historyBlock}` : '',
    includeDeskDump ? `MEMORY BANK (${params.memFocus}):\n${params.memBlock || '(None)'}` : '',
    includeDeskDump ? `POCKET PDA CONTEXT:\n${params.pdaContext}` : '',
    `USER: ${params.query}`,
  ].filter(Boolean).join('\n\n');

  return { intent, deepDive, includeDeskDump, includeTeams, prompt };
}

export function enforceConciseReplyDiscipline(
  text: string,
  options: { intent: WednesdayIntent; deepDive: boolean }
): string {
  const clean = text.trim();
  if (options.deepDive || options.intent === 'personal-desk-or-faith') return clean;
  const sentences = clean.replace(/\n+/g, ' ').split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(Boolean);
  if (sentences.length <= 5) return clean;
  return sentences.slice(0, 5).join(' ');
}

function tryOfflineStandaloneMathOrSports(q: string, intent: WednesdayIntent, deepDive: boolean, lang: AppLang = 'en'): { text: string; chips: WednesdayActionChip[] } | null {
  if (intent === 'standalone-math-prob') {
    const oddsM = q.match(/(?:odds|moneyline|implied|house edge|vig)\D*([+-]\d{3,4})\b/i);
    if (oddsM) {
      const odds = Number(oddsM[1]);
      if (Number.isFinite(odds) && odds !== 0) {
        const implied = odds < 0 ? (-odds / (-odds + 100)) * 100 : (100 / (odds + 100)) * 100;
        const win100 = odds < 0 ? (100 / -odds) * 100 : odds;
        const txt =
          lang === 'es'
            ? `Con momio ${odds > 0 ? '+' : ''}${odds}, la probabilidad implícita de equilibrio es ${implied.toFixed(2)}% ($100 dejan ${win100.toFixed(2)} de ganancia). En un mercado -110/-110, cada lado implica 52.38% (104.76% total), dando ~4.55% de ventaja a la casa.`
            : lang === 'fr'
              ? `À la cote ${odds > 0 ? '+' : ''}${odds}, la probabilité implicite est de ${implied.toFixed(2)}% (100 $ rapportent ${win100.toFixed(2)} $ de gain). Sur -110/-110, chaque côté implique 52,38% (104,76% total), soit ~4,55% de marge.`
              : `At ${odds > 0 ? '+' : ''}${odds}, implied break-even win probability is ${implied.toFixed(2)}% (a $100 stake nets ${win100.toFixed(2)} profit). Standard -110/-110 markets imply 52.38% per side (104.76% total), yielding ~4.55% sportsbook house edge.${deepDive ? ' Formula: negative odds use |O|/(|O|+100); positive odds use 100/(O+100).' : ''}`;
        return { text: txt, chips: [{ label: lang === 'es' ? 'Abrir Simulador Monte Carlo' : lang === 'fr' ? 'Ouvrir Labo Monte-Carlo' : 'Open Monte Carlo Sim Lab', actionType: { type: 'open-calculator' } }] };
      }
    }
    const pctM = q.match(/(\d+(?:\.\d+)?)\s*%\s*(?:of|de|\*)\s*(\d+(?:\.\d+)?)/i);
    if (pctM) {
      return { text: `${pctM[1]}% → ${pctM[2]} = ${formatCleanNumber((Number(pctM[1]) / 100) * Number(pctM[2]))}.`, chips: [{ label: 'Calculator', actionType: { type: 'open-calculator' } }] };
    }
    const exprCandidate = q.replace(/^(?:what is|what's|calculate|compute|solve|eval|cu[aá]nto es|combien fait)\s+/i, '').replace(/[?]+$/g, '').trim();
    if (/^[0-9pi().+\-*/^%\s]+$/i.test(exprCandidate) && /\d/.test(exprCandidate)) {
      try {
        const ev = evaluateMathExpression(exprCandidate, { deg: true });
        return { text: `${exprCandidate} = ${ev.formatted}.`, chips: [{ label: 'Calculator', actionType: { type: 'open-calculator' } }] };
      } catch {}
    }
    if (/house edge|roulette|blackjack|parlay|ventaja de la casa/i.test(q)) {
      const txt =
        lang === 'es'
          ? 'La ruleta americana (00) tiene 5.26% de ventaja de la casa (2/38), la europea (0) tiene 2.70% (1/37) y el blackjack básico ronda 0.5%. Los parlays multiplican el margen de la casa en cada selección.'
          : lang === 'fr'
            ? 'La roulette américaine (00) a un avantage maison de 5,26% (2/38), l’européenne (0) de 2,70% (1/37) et le blackjack de base ~0,5%. Les combinés cumulent la marge sur chaque sélection.'
            : 'American double-zero roulette has a 5.26% house edge (2/38), European single-zero roulette has 2.70% (1/37), and basic-strategy blackjack is ~0.5%. Multi-leg parlays compound the sportsbook hold across every leg, lowering expected value versus single bets.';
      return { text: txt, chips: [{ label: 'Monte Carlo Sim Lab', actionType: { type: 'open-calculator' } }] };
    }
  }
  if (intent === 'sports') {
    const teams = loadFavoriteTeams();
    const matchedTeam = teams.find(t => q.toLowerCase().includes(t.toLowerCase().split(' ').slice(-1)[0]));
    const teamTag = matchedTeam ? ` (${matchedTeam})` : '';
    const txt =
      lang === 'es'
        ? `No tengo marcador deportivo en vivo sin conexión${teamTag}, así que no inventaré resultados ni lesiones. Comparte estadísticas o momios aquí—o usa el Simulador Monte Carlo—para un análisis objetivo.`
        : lang === 'fr'
          ? `Je n’ai pas de score sportif en direct hors-ligne${teamTag}, je ne devinerai donc aucun résultat. Partage les stats ici—ou lance le Labo Monte-Carlo—pour une analyse objective.`
          : `I do not have a live sports scoreboard feed while offline${teamTag}, so I will not guess current scores or injuries. Paste matchup stats or odds here—or run the Fantasy Matchup Monte Carlo Sim inside Calculator—for an objective breakdown without hype.`;
    return { text: txt, chips: [{ label: lang === 'es' ? 'Abrir Simulador' : lang === 'fr' ? 'Ouvrir Labo Sim' : 'Open Monte Carlo Sim Lab', actionType: { type: 'open-calculator' } }] };
  }
  return null;
}

function isExternalFeedQuestion(norm: string): boolean {
  return /\b(traffic|commute|live score|current score|today'?s score|box score|stock price|stocks|breaking news|latest news|headlines)\b/.test(norm);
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
  return /\b(unpack that|second part|first part|stress test|stress-test|make flashcards out of that|flashcards from that|elaborate on that|explain that|go deeper on that|tell me more about that|summarize that|why does that matter|walk me through the next step|next step|guiame en el siguiente paso|siguiente paso|guide moi pour l etape suivante|etape suivante)\b/.test(
    norm
  );
}

function buildLocalScriptureCounsel(
  q: string,
  store = loadPdaStore(),
  books: Book[] = [],
  now = new Date()
): string {
  return buildPersonalMentorSynthesis(q, store, books, now).text;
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
  'being', 'below', 'between', 'biggest', 'could', 'define', 'doing', 'during', 'either', 'enough',
  'every', 'explain', 'first', 'found', 'from', 'further', 'give', 'great', 'have', 'having',
  'here', 'however', 'important', 'inside', 'instead', 'into', 'itself', 'just', 'know', 'largest',
  'later', 'like', 'little', 'longest', 'make', 'many', 'might', 'more', 'most', 'much', 'need',
  'never', 'often', 'only', 'other', 'others', 'outside', 'people', 'perhaps', 'place', 'point',
  'quite', 'rather', 'really', 'right', 'second', 'should', 'show', 'since', 'small', 'smallest',
  'some', 'something', 'sometimes', 'still', 'study', 'such', 'system', 'tallest', 'tell', 'than',
  'that', 'their', 'them', 'then', 'there', 'these', 'they', 'thing', 'things', 'think', 'this',
  'those', 'though', 'three', 'through', 'today', 'together', 'toward', 'under', 'until', 'using',
  'various', 'very', 'want', 'were', 'what', 'whats', 'when', 'where', 'whether', 'which', 'while',
  'whose', 'with', 'within', 'without', 'world', 'would', 'years', 'your', 'yours',
]);

function escapeRegexTerm(term: string): string {
  return term.replace(/[.*+?^${}()|[\]\\]/g, (ch) => '\\' + ch);
}

const OFFLINE_ALMANAC_FACTS: Array<{ test: RegExp; answer: string; source: string }> = [
  {
    test: /\b(biggest|largest|deepest)\b.*\bocean\b|\bocean\b.*\b(biggest|largest|deepest)\b/i,
    answer: "The **Pacific Ocean** is the largest and deepest ocean on Earth, covering about 63.8 million square miles (165.2 million sq km)—roughly one-third of the planet's surface—and reaching ~36,000 feet (10,984 m) at the Mariana Trench.",
    source: 'Offline Reference Almanac · Oceans & Geography',
  },
  {
    test: /\b(smallest|shallowest)\b.*\bocean\b|\bocean\b.*\b(smallest|shallowest)\b/i,
    answer: "The **Arctic Ocean** is the smallest and shallowest of the world's five major oceans, covering about 5.4 million square miles (14 million sq km).",
    source: 'Offline Reference Almanac · Oceans & Geography',
  },
  {
    test: /\b(how many|list|name).*\boceans?\b/i,
    answer: 'There are **five recognized oceans** (largest to smallest): **Pacific, Atlantic, Indian, Southern (Antarctic), and Arctic**.',
    source: 'Offline Reference Almanac · Oceans & Geography',
  },
  {
    test: /\b(largest|biggest)\b.*\bcontinent\b|\bcontinent\b.*\b(largest|biggest)\b/i,
    answer: '**Asia** is the largest continent by both land area (~17.2 million sq miles / 44.6 million sq km) and population.',
    source: 'Offline Reference Almanac · World Geography',
  },
  {
    test: /\b(longest)\b.*\briver\b|\briver\b.*\b(longest)\b/i,
    answer: 'The **Nile River** (~4,132 miles / 6,650 km) and the **Amazon River** (~4,000 miles / 6,400 km, largest by water volume) are the two longest rivers on Earth.',
    source: 'Offline Reference Almanac · Rivers & Streams',
  },
  {
    test: /\b(tallest|highest)\b.*\bmountain\b|\bmountain\b.*\b(tallest|highest)\b/i,
    answer: '**Mount Everest** in the Himalayas is the highest mountain above sea level at **29,031.7 feet (8,848.86 m)**.',
    source: 'Offline Reference Almanac · World Geography',
  },
  {
    test: /\b(largest|biggest)\b.*\bdesert\b|\bdesert\b.*\b(largest|biggest)\b/i,
    answer: 'By total area, **Antarctica** is the largest cold desert (~5.5 million sq miles). The **Sahara** (~3.6 million sq miles) is the largest hot desert.',
    source: 'Offline Reference Almanac · Deserts & Steppes',
  },
  {
    test: /\b(largest|biggest)\b.*\bplanet\b|\bplanet\b.*\b(largest|biggest)\b/i,
    answer: '**Jupiter** is the largest planet in our solar system—more than twice as massive as all the other planets combined.',
    source: 'Offline Reference Almanac · Astronomy',
  },
  {
    test: /\b(closest|nearest)\b.*\bplanet\b.*\bsun\b/i,
    answer: '**Mercury** is the closest planet to the Sun (orbiting at an average distance of ~36 million miles / 57.9 million km).',
    source: 'Offline Reference Almanac · Astronomy',
  },
  {
    test: /\bspeed of light\b/i,
    answer: 'The speed of light in a vacuum is **299,792,458 meters per second** (about **186,282 miles per second**).',
    source: 'Offline Reference Almanac · Physics Constants',
  },
  {
    test: /\bboiling point\b.*\bwater\b|\bwater\b.*\bboiling\b/i,
    answer: 'At standard sea-level pressure (1 atm), pure water boils at **212°F (100°C / 373.15 K)** and freezes at **32°F (0°C)**.',
    source: 'Offline Reference Almanac · Chemistry & Physics',
  },
  {
    test: /\bhow many\b.*\b(books|chapters)\b.*\bbible\b/i,
    answer: 'The standard Protestant Bible has **66 books** (39 Old Testament, 27 New Testament) and **1,189 chapters** (all indexed offline in your Pocket PDA Bible reader).',
    source: 'Offline Bible Reference (KJV)',
  },
  {
    test: /\b(what|which)\s+oil\b.*\bq5\b|\bvw\s*502\s*00\b|\bea888\b.*\boil\b/i,
    answer: 'The 2013 Audi Q5 2.0T (EA888 Gen 2) specifies **VW 502 00** (or 504 00) full synthetic **5W-40** (~4.6 L / 4.9 qt capacity, ACEA A3/B4). Add max 0.5–1.0 qt on level ground if the yellow Oil Min alert illuminates.',
    source: 'Offline 2013 Audi Q5 EA888 Field Dossier',
  },
  {
    test: /\btorsen\b|\b40\s*:\s*60\b|\bquattro\b.*\b(split|ratio|diff)\b/i,
    answer: 'The 2013 Audi Q5 employs a mechanical **Torsen Type-C center differential** with a default **40:60 front-to-rear torque split**, shifting traction across axles instantaneously with 0 ms electronic delay.',
    source: 'Offline Reference Almanac · Drivetrain Physics',
  },
  {
    test: /\b150,?000\b.*\brpm\b|\bk03\b.*\bturbo\b/i,
    answer: 'Under load, the EA888 **BorgWarner K03 turbocharger** spins beyond **150,000 RPM** driven by exhaust gas enthalpy—one reason brief 20–30 second warm-down idling protects its oil-cooled center cartridge.',
    source: 'Offline Reference Almanac · Forced Induction',
  },
  {
    test: /\b38\s*(?:us|μs|microseconds)\b|\brelativity\b.*\bgps\b|\bgps\b.*\brelativity\b/i,
    answer: 'GPS atomic clocks gain **+45 μs/day** from weaker gravity (General Relativity) and lose **-7 μs/day** from orbital speed (Special Relativity), netting **+38 microseconds per day**—which equals ~**11.4 km/day** of range error if uncorrected.',
    source: 'Offline Reference Almanac · Relativistic PNT',
  },
  {
    test: /\bzupt\b|\bzero[- ]velocity update\b/i,
    answer: '**ZUPT (Zero-Velocity Update)** detects stationary stops (e.g., at red lights or inside tunnels) and resets inertial accelerometer velocity error back to zero before quadratic drift (`0.5·a·t²`) compounds.',
    source: 'Offline Reference Almanac · Navigation Systems',
  },
  {
    test: /\bqnx\b.*\b(fat32|sd|mmi|10,?000)\b|\bmmi\b.*\b(fat32|limit|sdxc)\b/i,
    answer: 'The 2013 Audi Q5 **MMI 3G+ QNX** system expects **FAT32** formatting and caps indexing at **10,000 files**, **1,000 files per folder**, **8 directory levels**, and embedded JPEG album art `<= 500x500 px`.',
    source: 'Offline 2013 Audi Q5 QNX Reference',
  },
  {
    test: /\b(what|when|how)\b.*\bfibonacci\b.*\b(sunflower|golden angle)\b/i,
    answer: 'Sunflower seed heads pack spirals in adjacent Fibonacci counts (e.g., 34 & 55) separated by the **137.5° Golden Angle**, minimizing leaf/seed self-shading cleanly.',
    source: 'Offline Reference Almanac · Botanical Geometry',
  },
  {
    test: /\bwhy\b.*\b(honeybee|bee)s?\b.*\bhexagon/i,
    answer: 'Per Thomas Hales’s **Honeycomb Conjecture (1999)**, regular hexagons enclose maximum honey storage using minimum wax wall perimeter with 120° shared structural joints.',
    source: 'Offline Reference Almanac · Creation & Geometry',
  },
  {
    test: /\bwhy\b.*\bice\b.*\bfloat/i,
    answer: 'Hydrogen bonding pushes water molecules into an open hexagonal crystal below **4°C**, making solid ice ~9% less dense than liquid water so lakes freeze on top while aquatic life survives below.',
    source: 'Offline Reference Almanac · Physical Chemistry',
  },
  {
    test: /\bwhy\b.*\bsky\b.*\bblue\b/i,
    answer: '**Rayleigh scattering**: atmospheric nitrogen and oxygen molecules scatter short **~450 nm blue light** nearly ten times more intensely than long red wavelengths across the sky.',
    source: 'Offline Reference Almanac · Atmospheric Optics',
  },
  {
    test: /\bbox breathing\b|\b4-4-4-4\b/i,
    answer: '**Box Breathing (4s inhale · 4s hold · 4s exhale · 4s hold)** stimulates vagal parasympathetic release within 90 seconds, calmly lowering pulse and post-shift stress.',
    source: 'Offline Reference Almanac · Physiology & Stillness',
  },
  {
    test: /\bglymphatic\b|\bwhy\b.*\bsleep\b.*\bclean/i,
    answer: 'During slow-wave deep sleep, brain interstitial space widens ~60%, enabling cerebrospinal fluid (**glymphatic clearance**) to flush daily metabolic byproducts cleanly.',
    source: 'Offline Reference Almanac · Physiology',
  },
  {
    test: /\ba4\b.*\b440\b|\bequal temperament\b/i,
    answer: 'Equal temperament multiplies each semitone frequency by the **12th root of 2 (`2^(1/12) ≈ 1.059463`)** above **A4 = 440 Hz**, allowing seamless modulation across all 12 keys.',
    source: 'Offline Reference Almanac · Musical Acoustics',
  },
];

function lookupOfflineAlmanac(query: string): { answer: string; source: string } | null {
  for (const item of OFFLINE_ALMANAC_FACTS) {
    if (item.test.test(query)) return { answer: item.answer, source: item.source };
  }
  return null;
}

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
  sourceText: string,
  excludeAnalogyIds: string[] = []
): { text: string; analogyId: string } {
  const keyTerms = extractKeyTerms(sourceText, 7);
  const expLower = explanation.toLowerCase();
  const nailed = keyTerms.filter(t => expLower.includes(t));
  const missed = keyTerms.filter(t => !expLower.includes(t));
  const analogy = selectEverydayAnalogy(
    `${explanation} ${sourceLabel} ${sourceText.slice(0, 400)}`,
    'lesson',
    excludeAnalogyIds
  );

  const lines = [
    `Good work putting that into your own everyday words${sourceLabel ? ` (${sourceLabel})` : ''}. Sitting side by side on it:`,
    '',
    nailed.length > 0
      ? `• **What You Nailed:** You captured ${nailed.slice(0, 4).map(w => `"${w}"`).join(', ')} naturally in plain language.`
      : `• **Solid Starting Angle:** Your own phrasing gives us a practical foundation to sharpen together.`,
    missed.length > 0
      ? `• **Next Building Block to Fold In:** Connect ${missed.slice(0, 4).map(w => `"${w}"`).join(', ')} directly back to your plain explanation.`
      : `• **Complete Coverage:** You touched every primary anchor term on the desk.`,
  ];
  return { text: lines.join('\n'), analogyId: analogy.id };
}


interface VaultRagChunk {
  id: string;
  book: string;
  title: string;
  page: number;
  keywords: string[];
  excerpt: string;
}

let cachedVaultRagChunks: VaultRagChunk[] | null = null;
let ragLoadPromise: Promise<VaultRagChunk[]> | null = null;

async function ensureVaultRagIndex(): Promise<VaultRagChunk[]> {
  if (cachedVaultRagChunks && cachedVaultRagChunks.length > 0) return cachedVaultRagChunks;
  if (ragLoadPromise) return ragLoadPromise;
  if (typeof fetch !== 'function') return [];

  ragLoadPromise = (async () => {
    const urls: string[] = [];
    if (typeof document !== 'undefined' && document.baseURI) {
      try {
        urls.push(new URL('packs/books-rag-index.json', document.baseURI).toString());
      } catch {}
    }
    urls.push('./packs/books-rag-index.json', '/packs/books-rag-index.json');
    for (const url of Array.from(new Set(urls))) {
      try {
        const res = await fetch(url);
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (!res.ok || ct.includes('text/html')) continue;
        const data = (await res.json()) as { chunks?: VaultRagChunk[] };
        if (data && Array.isArray(data.chunks) && data.chunks.length > 0) {
          cachedVaultRagChunks = data.chunks;
          return cachedVaultRagChunks;
        }
      } catch {}
    }
    ragLoadPromise = null;
    return cachedVaultRagChunks ?? [];
  })();

  return ragLoadPromise;
}

function stripQuestionFraming(raw: string): string {
  return raw
    .trim()
    .replace(/^(?:hey|hi|please|can you|could you|tell me|what(?:'s| is| are)|who(?:'s| is| are)|where(?:'s| is| are)|when(?:'s| is| are)|why(?:'s| is| are)|how(?:'s| is| are| much| many| long| big| tall))\b[\s,:-]*/i, '')
    .replace(/\b(?:in the world|on earth|of all time|right now)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const WEDNESDAY_TERM_EQUIVS: Record<string, string[]> = {
  biggest: ['largest', 'greatest', 'vast', 'pacific'],
  largest: ['biggest', 'greatest', 'vast'],
  tallest: ['highest', 'everest'],
  highest: ['tallest', 'peak'],
  smallest: ['tiniest', 'least', 'arctic'],
  ocean: ['oceans', 'pacific', 'atlantic', 'oceanography', 'marine', 'sea'],
  oceans: ['ocean', 'pacific', 'atlantic', 'oceanography', 'marine'],
  river: ['rivers', 'streams', 'nile', 'amazon'],
  rivers: ['river', 'streams', 'nile', 'amazon'],
  lake: ['lakes', 'wetlands'],
  lakes: ['lake', 'wetlands'],
  desert: ['deserts', 'steppes', 'sahara'],
  deserts: ['desert', 'steppes', 'sahara'],
  forest: ['forests', 'grasslands'],
  forests: ['forest', 'grasslands'],
  habit: ['habits', 'cue', 'routine'],
  habits: ['habit', 'cue', 'routine'],
};

function runLayer3LocalDeskSearch(
  query: string,
  store: PdaStore,
  books: Book[]
): { text: string; topSource?: string; shelfLines?: string[]; bestBookJump?: { bookId: string; title: string; page: number } } | null {
  const cleanedQuery = stripQuestionFraming(query) || query.trim();
  const keywords = cleanedQuery
    .toLowerCase()
    .replace(/[^a-z0-9áéíóúüñàâçéèêëîïôûùüÿ\s-]/gi, ' ')
    .split(/\s+/)
    .map(w => w.trim())
    .filter(w => w.length >= 3 && !STOP_TERMS.has(w));

  if (keywords.length === 0) return null;

  const hits: Array<{ score: number; line: string; source: string; bookJump?: { bookId: string; title: string; page: number } }> = [];
  const stems = Array.from(new Set(keywords.flatMap(kw => {
    const out = [kw, ...(WEDNESDAY_TERM_EQUIVS[kw] ?? [])];
    if (kw.endsWith('s') && kw.length > 4) out.push(kw.slice(0, -1));
    return out;
  })));
  const scoreText = (hay: string) => {
    const low = hay.toLowerCase();
    let score = 0;
    for (const kw of stems) {
      const re = new RegExp('\\b' + escapeRegexTerm(kw), 'i');
      if (re.test(low)) score += keywords.includes(kw) ? 4 : 2;
    }
    if (query.trim().length >= 5 && low.includes(query.trim().toLowerCase())) score += 5;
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

  // 2b. 40-Book Preloaded EPUB Vault Index (with clickable [Title, p. X] jump-links)
  if (cachedVaultRagChunks && cachedVaultRagChunks.length > 0) {
    const ragScored: Array<{ score: number; chunk: VaultRagChunk }> = [];
    for (const chunk of cachedVaultRagChunks) {
      let s = 0;
      const titleLow = (chunk.title || '').toLowerCase();
      const excerptLow = (chunk.excerpt || '').toLowerCase();
      for (const kw of stems) {
        const re = new RegExp('\\b' + escapeRegexTerm(kw), 'i');
        if (re.test(titleLow)) s += keywords.includes(kw) ? 8 : 3;
        if (chunk.keywords?.includes(kw)) s += 3;
        if (re.test(excerptLow)) s += keywords.includes(kw) ? 4 : 2;
      }
      if (query.trim().length >= 5 && excerptLow.includes(query.trim().toLowerCase())) s += 5;
      if (s > 0) ragScored.push({ score: s, chunk });
    }
    ragScored.sort((a, b) => b.score - a.score);
    for (const { score, chunk } of ragScored.slice(0, 3)) {
      const cleanTitle = (chunk.title || chunk.book.replace(/\.epub$/i, '')).split(' — ')[0].trim();
      const pageNum = Math.max(1, (chunk.page || 1) * 4 - 3);
      const snippet = (chunk.excerpt || '').replace(/^offline-vault\/books\/[^\s]+\s*/i, '').replace(/\s+/g, ' ').trim();
      const matchedBook = books.find(
        b =>
          b.title.toLowerCase().includes(cleanTitle.toLowerCase().slice(0, 14)) ||
          chunk.book.toLowerCase().includes(b.title.toLowerCase().slice(0, 12))
      );
      hits.push({
        score: score + 1,
        line: `• [${cleanTitle}, p. ${pageNum}] ${snippet.slice(0, 210)}${snippet.length > 210 ? '…' : ''}`,
        source: `${cleanTitle} (p. ${pageNum})`,
        bookJump: matchedBook ? { bookId: matchedBook.id, title: matchedBook.title, page: pageNum } : undefined,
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
    const s = scoreText(`${h.name} ${h.subtitle} ${h.canonicalTime} ${h.prayerText} liturgy hours`);
    if (s > 0) {
      hits.push({
        score: s + 0.3,
        line: `• [Liturgy of the Hours: ${h.name}] (${h.canonicalTime}) — ${h.prayerText}`,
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
        bookJump: p.bookId ? { bookId: p.bookId, title: p.bookTitle, page: p.page ?? 1 } : undefined,
      });
    }
  }

  if (hits.length === 0) return null;

  const top = hits.sort((a, b) => b.score - a.score).slice(0, 5);
  const firstLine = top[0].line.replace(/^•\s*/, '');
  const restLines = top.slice(1).map(h => h.line);
  return {
    text: restLines.length > 0 ? `${firstLine}\n\n${restLines.join('\n')}` : firstLine,
    topSource: top[0]?.source,
    shelfLines: top.map(h => h.line),
    bestBookJump: top.find(h => h.bookJump)?.bookJump,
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
    educationStage?: EducationStage;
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
  const educationStage: EducationStage = options?.educationStage ?? loadEducationStage();
  const deskSnapshot = options?.deskSnapshot ?? getActiveDeskSnapshot();
  const deskDigest = buildDeskContextDigest({ store, books, deskSnapshot, educationStage, now });
  const thread = getDeskThreadState();
  const recentTurns = options?.recentTurns ?? thread.messages;
  const lastActiveTopic = options?.lastActiveTopic ?? thread.lastActiveTopic;
  const lastReferencedSource = options?.lastReferencedSource ?? thread.lastReferencedSource;
  const testMyGraspPending = options?.testMyGraspPending ?? thread.testMyGraspPending;

  const recentAnalogyIds = getRecentUsedAnalogyIds(recentTurns);
  const quietFocus = loadQuietFocusMode();

  const gear = discernConversationGear(q, {
    testMyGraspPending,
    hasActiveSource: Boolean(deskSnapshot.readerBook || deskSnapshot.activeNote),
  });

  const finalize = (reply: WednesdayReply, allowQuestions = false): WednesdayReply => {
    const cleanText = stripTrailingUnsolicitedQuestion(reply.text, allowQuestions || Boolean(reply.needsClarification));
    const cleanSpoken = stripTrailingUnsolicitedQuestion(reply.spokenText, allowQuestions || Boolean(reply.needsClarification));
    const finalReply: WednesdayReply = {
      gear,
      ...reply,
      text: cleanText,
      spokenText: cleanSpoken,
      turnMeta: reply.turnMeta ?? {
        gear: reply.gear ?? gear,
        activeConcept: reply.topic || lastActiveTopic,
        citedSources: reply.referencedSource ? [reply.referencedSource] : [],
        usedAnalogyIds: [],
      },
    };
    return maybeAttachRestReminder(finalReply, now, thread.restReminderShown);
  };

  // Compound Intent Decoupling: Execute concrete desk errand + personal/philosophical reflection cleanly
  const compound = splitCompoundIntent(q);
  if (compound) {
    const [errandPart, reflectPart] = compound;
    const errandReply = await runWednesdayCommand(errandPart, {
      ...options,
      testMyGraspPending: false,
    });
    const refreshedStore = loadPdaStore();
    const reflectReply = await runWednesdayCommand(reflectPart, {
      ...options,
      store: refreshedStore,
      testMyGraspPending: false,
    });
    const combinedText = `**Desk Action Logged:** ${errandReply.text}\n\n${reflectReply.text}`;
    return finalize({
      text: combinedText,
      spokenText: `${errandReply.spokenText}. ${reflectReply.spokenText}`,
      action: errandReply.action || reflectReply.action || { type: 'store-updated' },
      undo: errandReply.undo,
      usedAi: reflectReply.usedAi,
      modeLabel: reflectReply.modeLabel || 'On-Device · Compound Synthesis',
      gear: reflectReply.gear || 'pastoral_brother',
      turnMeta: reflectReply.turnMeta,
      topic: reflectReply.topic || errandReply.topic,
      referencedSource: reflectReply.referencedSource,
      actionChips: reflectReply.actionChips,
    });
  }

  if (!q) {
    const emptyText =
      lang === 'es'
        ? `${WEDNESDAY_IDENTITY_LINE}\n\nCuenta conmigo—estoy listo para ayudarte paso a paso con lecturas, tareas, apuntes o dudas.`
        : lang === 'fr'
          ? `${WEDNESDAY_IDENTITY_LINE}\n\nJe suis avec toi—prêt à avancer ensemble étape par étape sur tes lectures, tâches, notes ou questions.`
          : `${WEDNESDAY_IDENTITY_LINE}\n\nI've got your back—tell me what you would like us to walk through, summarize, schedule, or look up together.`;
    const emptySpoken =
      lang === 'es'
        ? 'Cuenta conmigo. Tu escritorio está listo cuando tú lo estés.'
        : lang === 'fr'
          ? 'Je suis avec toi. Ton bureau est prêt quand tu veux.'
          : "I've got your back—your desk is ready whenever you are.";
    return finalize({
      text: emptyText,
      spokenText: emptySpoken,
      usedAi: false,
      needsClarification: true,
    });
  }

  // 0. Creator / Pops Origin Question (STRICTLY ONLY WHEN EXPLICITLY ASKED)
  if (isCreatorOrPopsQuestion(norm)) {
    const reply = buildCreatorOriginResponse(lang);
    return finalize({
      text: reply,
      spokenText: reply,
      usedAi: false,
      modeLabel: 'W.E.D.N.E.S.D.A.Y. · Origin',
      topic: 'Creator of W.E.D.N.E.S.D.A.Y.',
    });
  }

  // 0. Automatic Name / Acronym Trigger (always deterministic offline & online)
  if (isNameOrAcronymQuestion(norm)) {
    const reply =
      lang === 'es'
        ? `${WEDNESDAY_IDENTITY_LINE}\n\nSoy Wednesday—tu compañero de estudio tranquilo y atento aquí en Pocket PDA, siempre listo para ayudarte con lecturas, tarjetas, apuntes, horario o Escritura.`
        : lang === 'fr'
          ? `${WEDNESDAY_IDENTITY_LINE}\n\nJe suis Wednesday—ton compagnon d’étude calme et attentif ici dans Pocket PDA, toujours prêt à t’aider avec tes lectures, cartes, notes, ton agenda ou les Écritures.`
          : `${WEDNESDAY_IDENTITY_LINE}\n\nI am Wednesday—your calm, observant study partner here in Pocket PDA, ready whenever you need a hand with reading, flashcards, notes, schedule, or Scripture.`;
    return finalize({
      text: reply,
      spokenText: reply,
      usedAi: false,
      topic: 'Identity of W.E.D.N.E.S.D.A.Y.',
    });
  }

  // 0a-teams. Favorite Teams Profile command
  const teamCmd = parseFavoriteTeamsCommand(q);
  if (teamCmd) {
    if (teamCmd.action === 'list') {
      const list = loadFavoriteTeams();
      const reply = `Your active Favorite Teams profile: ${list.join(', ')}. Say "set favorite teams: Team A, Team B" or "reset favorite teams" anytime.`;
      return finalize({ text: reply, spokenText: reply, usedAi: false, topic: 'Favorite Teams' });
    }
    if (teamCmd.action === 'reset') {
      const list = resetFavoriteTeams();
      const reply = `Favorite Teams reset to defaults: ${list.join(', ')}.`;
      return finalize({ text: reply, spokenText: reply, usedAi: false, topic: 'Favorite Teams' });
    }
    if (teamCmd.action === 'set' && teamCmd.teams) {
      const list = saveFavoriteTeams(teamCmd.teams);
      const reply = `Updated Favorite Teams: ${list.join(', ')}.`;
      return finalize({ text: reply, spokenText: reply, usedAi: false, topic: 'Favorite Teams' });
    }
    if (teamCmd.action === 'add' && teamCmd.teams) {
      const list = saveFavoriteTeams([...loadFavoriteTeams(), ...teamCmd.teams]);
      const reply = `Added to Favorite Teams. Active list: ${list.join(', ')}.`;
      return finalize({ text: reply, spokenText: reply, usedAi: false, topic: 'Favorite Teams' });
    }
  }

  // 0a. Formation, Training & Historical Pedagogy Question (always honest offline & online)
  if (isFormationBackgroundQuestion(norm)) {
    const reply = buildFormationBackgroundResponse();
    return finalize({
      text: reply,
      spokenText: reply,
      usedAi: false,
      modeLabel: 'On-Device · Formation Core',
      topic: 'Five-Fold Formation & Influences',
    });
  }

  const canUseAi = false;

  // 0b. Socratic "Test My Grasp" & "Teach It Back" Modes
  const graspCmdMatch = q.match(/^(?:test my grasp|teach it back|let me explain it back|check my understanding|feynman)(?:\s*[:\-]\s*(.*))?$/i);
  if (graspCmdMatch) {
    const isTeachBack = /teach it back|explain it back/i.test(q);
    const inlineExplanation = (graspCmdMatch[1] || '').trim();
    const activeSrc = buildActiveSourceText(deskSnapshot, recentTurns);
    if (!inlineExplanation) {
      const promptMsg = isTeachBack
        ? activeSrc.label
          ? lang === 'es'
            ? `Cuenta conmigo—vamos paso a paso. Explícame **${activeSrc.label}** con palabras sencillas, como si charláramos en la mesa. Primero celebraré lo que ya dominas y luego puliremos un detalle juntos.`
            : lang === 'fr'
              ? `Je suis avec toi—avançons étape par étape. Explique-moi **${activeSrc.label}** avec des mots simples, comme à table avec un ami. Je soulignerai d'abord ce que tu maîtrises déjà.`
              : `I've got your back—teach **${activeSrc.label}** back to me in plain everyday words, as if sitting across a kitchen table from a friend. I will cheer on what landed clearly first and gently help sharpen one small spot together.`
          : lang === 'es'
            ? 'Cuenta conmigo—explica cualquier idea de tu escritorio con tus propias palabras sencillas. Primero destacaré lo que ya quedó claro y luego avanzamos paso a paso.'
            : lang === 'fr'
              ? 'Je suis avec toi—explique n’importe quelle idée de ton bureau avec tes propres mots simples. Je commencerai par ce qui est déjà clair.'
              : "I've got your back—teach any concept on your desk back to me in plain everyday words, as if explaining it across a kitchen table. I will affirm what landed cleanly first and gently help with one or two spots."
        : activeSrc.label
          ? lang === 'es'
            ? `¡Con gusto! Con palabras sencillas, cuéntame la idea principal de ${activeSrc.label} como si se la explicaras a un amigo—vamos juntos paso a paso.`
            : lang === 'fr'
              ? `Avec plaisir ! Explique-moi avec des mots simples l'idée principale de ${activeSrc.label} comme à un ami—on avance ensemble.`
              : `Gladly! In plain, everyday words, tell me the core idea from ${activeSrc.label} as if sharing with a friend—no pressure, we will build on what you already see.`
          : lang === 'es'
            ? '¡Con gusto! Elige cualquier idea de tus lecturas o apuntes y explícame lo básico con palabras sencillas—aquí estoy para acompañarte.'
            : lang === 'fr'
              ? 'Avec plaisir ! Choisis une idée de tes lectures ou notes et explique-la simplement—je t’accompagne étape par étape.'
              : `Gladly! Pick any idea from your reading, notes, or flashcards and explain it to me in plain, everyday words—I am right here to walk through it with you.`;
      return finalize({
        text: promptMsg,
        spokenText: promptMsg,
        usedAi: false,
        modeLabel: isTeachBack
          ? lang === 'es'
            ? 'Track 2 · Explícalo con Tus Palabras'
            : lang === 'fr'
              ? 'Track 2 · Expliquer avec Tes Mots'
              : 'Track 2 · Teach It Back'
          : lang === 'es'
            ? 'Track 2 · Probar Comprensión'
            : lang === 'fr'
              ? 'Track 2 · Tester ma Compréhension'
              : 'Track 2 · Test My Grasp',
        testMyGraspPending: true,
        topic: isTeachBack ? `Teach It Back${activeSrc.label ? `: ${activeSrc.label}` : ''}` : activeSrc.label || 'Test My Grasp',
        referencedSource: activeSrc.citation || activeSrc.label,
      });
    }
    if (isTeachBack) {
      recordOrthopraxyPractice();
      const tb = evaluateTeachItBackOffline(inlineExplanation, activeSrc.label, activeSrc.text, educationStage);
      return finalize({
        text: tb.replyText,
        spokenText: tb.replyText,
        usedAi: false,
        modeLabel: 'On-Device · Teach It Back',
        testMyGraspPending: false,
        topic: activeSrc.label || 'Teach It Back',
        referencedSource: activeSrc.citation || activeSrc.label,
        turnMeta: {
          gear: 'lesson',
          activeConcept: activeSrc.label || 'Teach It Back',
          keyPoints: tb.affirmedPoints,
          citedSources: activeSrc.citation ? [activeSrc.citation] : [],
        },
      });
    }
    const evaluated = evaluateGraspOffline(inlineExplanation, activeSrc.label, activeSrc.text, recentAnalogyIds);
    return finalize({
      text: evaluated.text,
      spokenText: evaluated.text,
      usedAi: false,
      testMyGraspPending: false,
      topic: 'Test My Grasp',
      referencedSource: activeSrc.citation || activeSrc.label,
      turnMeta: {
        gear: 'lesson',
        activeConcept: activeSrc.label || 'Test My Grasp',
        usedAnalogyIds: [evaluated.analogyId],
        citedSources: activeSrc.citation ? [activeSrc.citation] : [],
      },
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
    if (/weather|radar|forecast/.test(lower)) {
      return finalize({
        text: 'Opening the Weather & NEXRAD Radar Room.',
        spokenText: 'Opening the Weather and Radar Room.',
        action: { type: 'open-weather' },
        usedAi: false,
      });
    }
    if (/setting|ajust|param/.test(lower)) {
      return finalize({
        text: lang === 'es' ? 'Abriendo Ajustes.' : lang === 'fr' ? 'Ouverture des Paramètres.' : 'Opening Settings.',
        spokenText: lang === 'es' ? 'Abriendo Ajustes.' : lang === 'fr' ? 'Ouverture des Paramètres.' : 'Opening Settings.',
        action: { type: 'open-settings' },
        usedAi: false,
      });
    }
    if (/stillness|meditat|breathe|breathwork|psychology|atomic habit|hindrance|calma|serenidad|respirar|psicolog|hábito|méditation|respirer|sérénité|psycholog|habitude/.test(lower)) {
      const wantReflect = /psycholog|psicolog|habit|hábito|habitude|reflect|reflex|loop|bucle|boucle|cbt|stoic|estoic|halt/.test(lower);
      const openMsg =
        lang === 'es'
          ? (wantReflect ? 'Abriendo Studio de Calma (Reflexión y Psicología).' : 'Abriendo Studio de Calma para respiración guiada y reinicio.')
          : lang === 'fr'
            ? (wantReflect ? 'Ouverture du Studio de Sérénité (Réflexion et Psychologie).' : 'Ouverture du Studio de Sérénité pour la respiration guidée.')
            : (wantReflect ? 'Opening Stillness Studio (Reflect & Psychology Vault).' : 'Opening Stillness Studio for guided breathing and reset.');
      return finalize({
        text: openMsg,
        spokenText: openMsg,
        action: { type: 'open-stillness', door: wantReflect ? 'reflect' : 'meditate' },
        usedAi: false,
      });
    }
    if (/library|books|biblioteca|bibliothèque/.test(lower)) {
      const libMsg = lang === 'es' ? 'Abriendo Biblioteca de Bolsillo.' : lang === 'fr' ? 'Ouverture de la Bibliothèque.' : 'Opening Pocket Library.';
      return finalize({
        text: libMsg,
        spokenText: libMsg,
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
    const lesson = buildFormationLessonReplyWithMeta({
      sourceText: src.text,
      label: src.label,
      citation: src.citation,
      userQuery: q,
      simplifyMode: false,
      excludeAnalogyIds: recentAnalogyIds,
    });
    const conciseSum = summarizeOfflineText(src.text, src.label, src.citation, 3);
    const analogyLine = lesson.text
      .split('\n')
      .find(l => l.startsWith('**Everyday Analogy')) || '';
    const reply = analogyLine ? `${conciseSum}\n\n${analogyLine}` : conciseSum;
    return finalize({
      text: reply,
      spokenText: reply,
      usedAi: false,
      modeLabel: 'On-Device · Lesson Scaffolding',
      topic: src.label,
      referencedSource: src.citation || src.label,
      turnMeta: {
        gear: 'lesson',
        activeConcept: src.label,
        keyPoints: lesson.keyPoints,
        usedAnalogyIds: [lesson.analogyId],
        citedSources: src.citation ? [src.citation] : [],
      },
    });
  }

  // 1c. Explain Simply (Plain Everyday Language + Lasallian Scaffolding + Lewisian Analogy)
  if (/\b(explain simply|in plain words|plain language|everyday analogy|break this down|explain in simple)\b/.test(norm)) {
    const src = buildActiveSourceText(deskSnapshot, recentTurns);
    const strippedTopic = q
      .replace(/^(?:please\s+)?(?:explain simply|break down|break this down)\s*(?:using an everyday analogy|in plain words|in plain language)?\s*[:\-]?\s*/i, '')
      .trim();
    const targetText = src.text || strippedTopic;
    const targetLabel = src.label || (strippedTopic ? strippedTopic.slice(0, 60) : '');

    if (!targetText) {
      const guidance = buildFormationLessonReplyWithMeta({
        sourceText:
          'Open any PDF chapter in Pocket Library, open a Note, or add a topic after "Explain simply" so we can lay out plain building blocks and an everyday analogy together.',
        label: 'How Everyday Explanations Work',
        userQuery: q,
        simplifyMode: true,
        excludeAnalogyIds: recentAnalogyIds,
      });
      return finalize({
        text: guidance.text,
        spokenText: guidance.text,
        usedAi: false,
        modeLabel: 'On-Device · Older-Brother Lesson',
        turnMeta: { gear: 'lesson', activeConcept: 'Everyday Explanations', usedAnalogyIds: [guidance.analogyId] },
      });
    }

    const offlineLesson = buildFormationLessonReplyWithMeta({
      sourceText: targetText,
      label: targetLabel || 'Current Passage',
      citation: src.citation,
      userQuery: q,
      simplifyMode: true,
      excludeAnalogyIds: recentAnalogyIds,
    });
    return finalize({
      text: offlineLesson.text,
      spokenText: offlineLesson.text,
      usedAi: false,
      modeLabel: 'On-Device · Older-Brother Lesson',
      topic: targetLabel || 'Plain-Language Lesson',
      referencedSource: src.citation || targetLabel,
      turnMeta: {
        gear: 'lesson',
        activeConcept: targetLabel || 'Plain-Language Lesson',
        keyPoints: offlineLesson.keyPoints,
        usedAnalogyIds: [offlineLesson.analogyId],
        citedSources: src.citation ? [src.citation] : [],
      },
    });
  }

  if (/\b(make flashcards from this page|flashcards from this page|make flashcards out of that|flashcards from that|create flashcards from this page|make flashcards)\b/.test(norm)) {
    const fromThread = /\b(out of that|from that)\b/.test(norm);
    const lastWed = [...recentTurns].reverse().find(m => m.role === 'wednesday');
    const src = fromThread && lastWed
      ? { label: lastActiveTopic || 'Wednesday Reply', text: lastWed.text, bookId: undefined, page: undefined, citation: lastReferencedSource || undefined }
      : buildActiveSourceText(deskSnapshot, recentTurns);

    if (!src.text) {
      return finalize({
        text: 'Open a book page, open a note, or discuss a topic with me first so I can propose SM-2 flashcards with preview checkboxes.',
        spokenText: 'Open a page or note first so I can draft flashcards for you to review.',
        usedAi: false,
      });
    }

    const candidates = buildOfflineFlashcardCandidates(
      src.text,
      src.label || 'Study Deck',
      src.bookId,
      src.page,
      src.citation,
      5
    );
    const preview = candidates.map((c, idx) => `${idx + 1}. **Q:** ${c.front}\n   **A:** ${c.back}`).join('\n');
    const reply = `Prepared ${candidates.length} SM-2 flashcard draft${candidates.length === 1 ? '' : 's'} for **${src.label || 'Study Deck'}** — check or uncheck any card below before saving:\n\n${preview}`;
    return finalize({
      text: reply,
      spokenText: `Prepared ${candidates.length} flashcard drafts from ${src.label || 'your desk'}. Review and save the ones you want.`,
      usedAi: false,
      topic: src.label,
      referencedSource: src.citation || src.label,
      flashcardCandidates: candidates,
    });
  }

  if (/\b(quiz me|self.?test)\b/.test(norm)) {
    const src = buildActiveSourceText(deskSnapshot, recentTurns);
    if (src.text) {
      const quizOut = buildOfflineQuizQuestions(src.text, src.label, 4);
      return finalize(
        {
          text: quizOut,
          spokenText: quizOut,
          usedAi: false,
          topic: 'Self-Test Quiz',
          referencedSource: src.citation || src.label,
        },
        true
      );
    }
  }

  if (/\b(define tough words here|define tough words|tough words here|define hard words|vocabulary on this page)\b/.test(norm)) {
    const src = buildActiveSourceText(deskSnapshot, recentTurns);
    if (!src.text) {
      return finalize({
        text: 'Open a book page or note first so I can identify and define the challenging vocabulary on it.',
        spokenText: 'Open a book page or note first so I can check its vocabulary.',
        usedAi: false,
      });
    }
    const candidates = extractVocabularyCandidates(src.text, 8);
    const offlineMatches: string[] = [];
    const unknownWords: string[] = [];
    for (const w of candidates) {
      if (offlineMatches.length >= 5) break;
      const entry = lookupWordOffline(w, lang);
      if (entry && entry.meanings[0]?.definitions[0]?.definition) {
        offlineMatches.push(`• **${entry.word}**: ${entry.meanings[0].definitions[0].definition}`);
        continue;
      }
      let matchedVault = null;
      for (const stem of lemmatizeWord(w)) {
        matchedVault = await lookupOfflineLexiconPack(stem, lang);
        if (matchedVault?.d) break;
      }
      if (matchedVault?.d) {
        offlineMatches.push(`• **${matchedVault.w}**${matchedVault.p ? ` *(${matchedVault.p})*` : ''}: ${matchedVault.d}`);
      } else if (unknownWords.length < 4) {
        unknownWords.push(w);
      }
    }
    const reply =
      offlineMatches.length > 0
        ? `**Key Vocabulary — ${src.label}** ${src.citation || ''}\n\n${offlineMatches.join('\n')}`
        : `Notable terms on ${src.label} ${src.citation || ''}: ${unknownWords.slice(0, 5).join(', ') || 'none detected'}. Tap Dictionary & Thesaurus to inspect specialized roots.`;
    return finalize({
      text: reply,
      spokenText: reply,
      usedAi: false,
      topic: src.label,
      referencedSource: src.citation || src.label,
    });
  }

  if (/\b(brief me for today|today s brief|morning brief|midday brief|evening brief|daily brief|briefing)\b/.test(norm)) {
    const hr = now.getHours();
    const timeSlot = hr < 12 ? 'Morning' : hr < 17 ? 'Midday' : 'Evening';
    const openTasks = store.tasks.filter(t => !t.completed);
    const doneToday = store.tasks.filter(t => t.completed && t.completedAt && toLocalDateIso(new Date(t.completedAt)) === today);
    const todayEvs = store.events.filter(e => e.date === today).sort((a, b) => a.startTime.localeCompare(b.startTime));
    const dueCards = loadFlashcards().filter(c => c.dueAt <= Date.now());
    const exams = loadExamGoals().filter(g => !g.completed && g.examDate >= today).sort((a, b) => a.examDate.localeCompare(b.examDate));
    const nextPrayer = store.reminders.find(r => r.enabled && r.kind === 'prayer' && r.triggerAt >= Date.now());
    const v = getDailyVerse(today);
    const liturgy = LITURGY_OF_THE_HOURS[timeSlot === 'Morning' ? 0 : timeSlot === 'Midday' ? 1 : 3];

    const lines: string[] = [`**${timeSlot} Spoken Desk Briefing (${today})**${quietFocus ? ' · Quiet Focus Active' : ''}`];
    lines.push(`• **Daily Verse:** ${v.reference} (${v.theme}) — "${v.text}"`);
    lines.push(`• **Prayer Anchor (${liturgy.name}):** ${timeSlot === 'Morning' ? v.prayerOfTheDay : liturgy.prayerText}`);

    if (!quietFocus) {
      if (timeSlot === 'Morning') {
        lines.push(`• **Top Priorities (${openTasks.length} open):** ${openTasks.slice(0, 3).map(t => `"${t.title}"`).join(', ') || 'Schedule is wide open'}.`);
        if (exams[0]) {
          const linkedBook = books.find(b => b.id === exams[0].bookId);
          const pace = linkedBook ? calculateReadingPace(linkedBook, exams[0].examDate, today) : null;
          lines.push(`• **Exam Reading Pace:** ${exams[0].title} (${exams[0].examDate})${pace ? ` — ${pace.pagesPerDay} pages/day target` : ''}.`);
        }
      } else if (timeSlot === 'Midday') {
        lines.push(`• **Desk Rhythm:** ${doneToday.length} completed today · ${openTasks.length} still open · ${dueCards.length} flashcard(s) due.`);
        lines.push(`• **Midday Wellness Check:** Step away for a glass of water, nourishing food, and three unhurried breaths before the afternoon block.`);
      } else {
        lines.push(`• **Evening Recap:** ${doneToday.length} task(s) finished cleanly today · ${todayEvs.length} calendar item(s) logged.`);
        lines.push(`• **Vault & Backup Check:** ${getLastExternalBackupLabel()}. Let tomorrow’s open items rest cleanly until morning.`);
      }
      if (nextPrayer) {
        lines.push(`• **Next Prayer Window:** ${nextPrayer.title} at ${new Date(nextPrayer.triggerAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`);
      }
    } else {
      lines.push(`• **Quiet Focus Mode:** Task pressure and exam countdowns are gently dimmed so you can linger cleanly in Scripture, prayer, and unhurried reflection.`);
    }

    const reply = lines.join('\n');
    return finalize({
      text: reply,
      spokenText: reply,
      usedAi: false,
      modeLabel: `On-Device · ${timeSlot} Briefing`,
      topic: `${timeSlot} Briefing`,
      referencedSource: v.reference,
    });
  }

  // 2. Define / Look up word
  const defineMatch = q.match(/^(?:define|meaning of|thesaurus|synonyms? for|look up|definir|définir)\s+(.+)$/i);
  if (defineMatch) {
    const word = defineMatch[1].trim().replace(/[?.!]+$/, '');
    return finalize({
      text: lang === 'es' ? `Buscando "${word}" en ${APP_LANG_LABELS[lang].name}.` : lang === 'fr' ? `Recherche de "${word}" en ${APP_LANG_LABELS[lang].name}.` : `Looking up "${word}" in ${APP_LANG_LABELS[lang].name}.`,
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
      const reply = `Current Liturgy Hour — ${suggested.name} (${suggested.canonicalTime}):\n${suggested.prayerText}\n\nDaily cadence: Morning (Lauds), Midday, Evening (Vespers), and Night (Compline)—all addressed directly to God.`;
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

  if (/what.*tasks|my tasks|my schedule|what'?s today|mis tareas|mi agenda|mes tâches|mon programme/.test(lower) && !isAdviceRequest(lower)) {
    const openTasks = store.tasks.filter(t => !t.completed);
    const todayEvs = store.events.filter(e => e.date === today);
    const reply =
      lang === 'es'
        ? `Tienes ${openTasks.length} tarea${openTasks.length === 1 ? '' : 's'} abierta${openTasks.length === 1 ? '' : 's'} y ${todayEvs.length} evento${todayEvs.length === 1 ? '' : 's'} hoy.${openTasks[0] ? ` Prioridad principal: "${openTasks[0].title}".` : ' ¡Todo se ve despejado y en paz!'}`
        : lang === 'fr'
          ? `Tu as ${openTasks.length} tâche${openTasks.length === 1 ? '' : 's'} ouverte${openTasks.length === 1 ? '' : 's'} et ${todayEvs.length} événement${todayEvs.length === 1 ? '' : 's'} aujourd'hui.${openTasks[0] ? ` Priorité : « ${openTasks[0].title} ».` : ' Tout est calme et dégagé !'}`
          : `You have ${openTasks.length} open task${openTasks.length === 1 ? '' : 's'} and ${todayEvs.length} calendar event${todayEvs.length === 1 ? '' : 's'} today.${openTasks[0] ? ` Top priority: "${openTasks[0].title}".` : ' Everything looks clear and peaceful!'}`;
    const modeLabel =
      lang === 'es'
        ? 'Track 1 · Agenda Instantánea'
        : lang === 'fr'
          ? 'Track 1 · Programme Instantané'
          : 'Track 1 · Today Snapshot';
    return finalize({ text: reply, spokenText: reply, usedAi: false, modeLabel });
  }

  // 8b. TRACK 1 — Instant 0ms Direct Utility (Greetings, Time/Date, Contacts, Audi Q5 Roadside Vitals)
  if (
    /^(howdy|hey|hello|hi|yo|hiya|good morning|good afternoon|good evening|morning|afternoon|evening|hola|buenos d[ií]as|buenas tardes|bonjour|salut|coucou)[!.,?\s]*$/i.test(lower) ||
    /^(howdy|hey|hello|hi|good morning|good afternoon|good evening|morning)\b.*(wednesday|friend|there|buddy|today)/i.test(lower) ||
    /^(how (?:are|you) doing|how are you|how's it going|how's your day|how are things|how do you do|what'?s up|c[oó]mo est[aá]s|comment vas-tu)/i.test(lower)
  ) {
    const hr = now.getHours();
    const timeGreeting = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
    const openCount = store.tasks.filter(t => !t.completed).length;
    const v = getDailyVerse(today);
    const reply =
      lang === 'es'
        ? `¡Hola, amigo! Cuenta conmigo—estoy aquí listo en Track 1 para utilidades al instante (hora, tareas, clima, Q5) o en Track 2 para caminar juntos paso a paso en tus estudios (${openCount} tareas abiertas · ${v.reference}).`
        : lang === 'fr'
          ? `Bonjour, mon ami ! Je suis avec toi : Track 1 pour l'utilitaire instantané (heure, tâches, météo, Q5) ou Track 2 pour avancer ensemble étape par étape dans tes études (${openCount} tâches ouvertes · ${v.reference}).`
          : `${timeGreeting}, friend! I've got your back—Track 1 is ready for instant utilities (weather, time, tasks, calculations, Q5 vitals) and Track 2 for gentle step-by-step study guidance. You have ${openCount} open task${openCount === 1 ? '' : 's'} today, and today's verse is ${v.reference}.`;
    const modeLabel =
      lang === 'es'
        ? 'Track 1 · Saludo Instantáneo'
        : lang === 'fr'
          ? 'Track 1 · Accueil Instantané'
          : 'Track 1 · Instant Greeting';
    return finalize({ text: reply, spokenText: reply, usedAi: false, modeLabel });
  }

  if (/^(thank|thanks|thank you|much obliged|appreciate|gracias|merci)/i.test(lower)) {
    const reply =
      lang === 'es'
        ? 'Con mucho gusto, amigo. Siempre es un honor servirte.'
        : lang === 'fr'
          ? 'Avec grand plaisir, mon ami. Toujours à ton service.'
          : 'You are most welcome, friend. It is always a privilege to help—tap anytime.';
    const modeLabel =
      lang === 'es'
        ? 'Track 1 · Saludo Instantáneo'
        : lang === 'fr'
          ? 'Track 1 · Accueil Instantané'
          : 'Track 1 · Instant Greeting';
    return finalize({ text: reply, spokenText: reply, usedAi: false, modeLabel });
  }

  if (/\b(what time is it|current time|what'?s the time|today'?s date|what day is it|what is the date|qu[eé] hora es|qu[eé] d[ií]a es|quelle heure est-il|quel jour sommes-nous)\b/i.test(lower)) {
    const locale = APP_LANG_LABELS[lang]?.bcp47 || undefined;
    const tStr = now.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
    const dStr = now.toLocaleDateString(locale, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    const reply =
      lang === 'es'
        ? `Son las ${tStr} del ${dStr}.`
        : lang === 'fr'
          ? `Il est ${tStr}, nous sommes le ${dStr}.`
          : `It is ${tStr} on ${dStr}.`;
    const modeLabel =
      lang === 'es'
        ? 'Track 1 · Reloj Instantáneo'
        : lang === 'fr'
          ? 'Track 1 · Horloge Instantanée'
          : 'Track 1 · Instant Clock';
    const chipLabel =
      lang === 'es' ? 'Abrir Agenda' : lang === 'fr' ? 'Ouvrir Programme' : 'Open Schedule';
    return finalize({
      text: reply,
      spokenText: reply,
      usedAi: false,
      modeLabel,
      actionChips: [{ label: chipLabel, actionType: { type: 'navigate', target: 'calendar' } }],
    });
  }

  if (/\b(audi q5|q5 vitals|roadside vitals|vw 502|502\.00|ea888|tire pressure|quattro torsen)\b/i.test(lower)) {
    const reply =
      lang === 'es'
        ? [
            '**Track 1 · Datos de Ruta 2013 Audi Q5 (2.0T EA888):**',
            '• **Aceite:** VW 502.00 sintético 5W-40 (~4.9 qt / 4.6 L); presión en ralentí >= 1.2 bar en caliente.',
            '• **Llantas en Frío:** 32 PSI adelante / 35 PSI atrás (carga normal) · Torque de birlos 103 lb-ft (140 Nm).',
            '• **Tracción y Refrigerante:** Diferencial central Torsen 40:60 · Refrigerante rosa G12++/G13 50/50 · Batería AGM 12V (12.6V reposo).',
          ].join('\n')
        : lang === 'fr'
          ? [
              '**Track 1 · Repères Route 2013 Audi Q5 (2.0T EA888) :**',
              '• **Huile :** VW 502.00 synthétique 5W-40 (~4,6 L / 4,9 qt) ; pression ralenti chaud >= 1,2 bar.',
              '• **Pneus à Froid :** 32 PSI avant / 35 PSI arrière · Couple écrous 140 Nm (103 lb-ft).',
              '• **Transmission & Liquide :** Torsen 40:60 · Liquide rose G12++/G13 50/50 · Batterie AGM 12V (12,6V repos).',
            ].join('\n')
          : [
              '**Track 1 · 2013 Audi Q5 (2.0T EA888) Roadside Vitals:**',
              '• **Oil Spec:** VW 502.00 full synthetic 5W-40 (~4.9 qt / 4.6 L); keep idle pressure >= 1.2 bar warm.',
              '• **Cold Tires:** 32 PSI front / 35 PSI rear (light load) · Check lug torque 103 lb-ft (140 Nm).',
              '• **Drivetrain & Coolant:** Torsen center diff 40:60 F:R · Pink G12++/G13 50/50 · AGM 12V trunk well (12.6V resting).',
              '• **Watch Items:** Listen for PCV diaphragm whistle at idle and verify turbo boost charge hose clamps if EPC lights.',
            ].join('\n');
    const modeLabel =
      lang === 'es'
        ? 'Track 1 · Datos Audi Q5'
        : lang === 'fr'
          ? 'Track 1 · Repères Audi Q5'
          : 'Track 1 · Audi Q5 Vitals';
    return finalize({
      text: reply,
      spokenText: '2013 Audi Q5 Roadside Vitals: VW 502.00 5W-40 oil 4.9 quarts, 32 PSI front 35 PSI rear tires, G13 coolant, 12.6 volt AGM resting.',
      usedAi: false,
      modeLabel,
      topic: '2013 Audi Q5 Roadside Vitals',
      actionChips: [
        { label: lang === 'es' ? 'Abrir Lab Auto CAN' : lang === 'fr' ? 'Ouvrir Labo Auto CAN' : 'Open Auto CAN Lab', actionType: { type: 'open-alexandria' } },
      ],
    });
  }

  const contactQueryMatch = q.match(/^(?:find contact|lookup contact|phone for|number for|email for|buscar contacto|tel[eé]fono de|chercher contact)\s+(.+)$/i);
  if (contactQueryMatch) {
    const needle = contactQueryMatch[1].trim().toLowerCase();
    const match = store.contacts.find(c => `${c.name} ${c.org} ${c.roleTag || ''}`.toLowerCase().includes(needle));
    const reply = match
      ? `**${match.name}**${match.roleTag ? ` (${match.roleTag})` : match.org ? ` (${match.org})` : ''}: ${match.phone || '—'} · ${match.email || '—'}`
      : lang === 'es'
        ? `No se encontró ningún contacto para "${contactQueryMatch[1].trim()}". Abre Contactos para agregar o revisar entradas.`
        : lang === 'fr'
          ? `Aucun contact trouvé pour « ${contactQueryMatch[1].trim()} ». Ouvre Contacts pour ajouter ou consulter tes fiches.`
          : `No saved contact matches "${contactQueryMatch[1].trim()}". Open Contacts to add or view entries.`;
    return finalize({
      text: reply,
      spokenText: reply,
      usedAi: false,
      modeLabel: lang === 'es' ? 'Track 1 · Contactos' : lang === 'fr' ? 'Track 1 · Contacts' : 'Track 1 · Contacts',
      actionChips: [{ label: lang === 'es' ? 'Abrir Contactos' : lang === 'fr' ? 'Ouvrir Contacts' : 'Open Contacts', actionType: { type: 'navigate', target: 'contacts' } }],
    });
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

  // 8d. Layer 2 — Cached Weather + Honest External Boundaries (news, traffic, live sports)
  if (isWeatherFeedQuestion(norm)) {
    const cached = await loadCachedWeather();
    if (cached) {
      const c = cached.current;
      const locTitle = `${cached.location.name}${cached.location.admin1 ? `, ${cached.location.admin1}` : ''}`;
      const pollenSummary = cached.pollen.rings.map(r => `${r.label}: ${r.level}`).join(' · ');
      const aqiPart = cached.airQuality.usAqi !== null ? ` · US AQI ${cached.airQuality.usAqi} (${cached.airQuality.aqiCategory})` : '';
      const alertLines =
        cached.alerts.length > 0
          ? `\n\nActive NWS Alerts:\n${cached.alerts.map(a => `• ${a.event}: ${a.headline}`).join('\n')}`
          : '';
      const reply = [
        `Cached Forecast for ${locTitle} (${formatLastSyncedLabel(cached.syncedAt)}):`,
        `• Now: ${c.tempF}°F (${c.conditionLabel}, feels like ${c.feelsLikeF}°F) · High ${c.highF}°F / Low ${c.lowF}°F`,
        `• Wind: ${c.windMph} mph ${c.windCompass} · Humidity: ${c.humidityPct}% · Pressure: ${c.pressureInHg} inHg${aqiPart}`,
        `• Pollen (${cached.pollen.badgeLabel}): ${pollenSummary}${alertLines}`,
      ].join('\n');
      return finalize({
        text: reply,
        spokenText: `Cached weather for ${cached.location.name}: ${c.tempF} degrees, ${c.conditionLabel}, high ${c.highF}, low ${c.lowF}.`,
        usedAi: false,
        topic: 'Cached Weather Forecast',
        actionChips: [{ label: 'Open Weather Room', actionType: { type: 'open-weather' } }],
      });
    }
    const loc = loadPrayerLocation();
    const reply = `No weather forecast is cached on-device yet${loc?.label ? ` for ${loc.label}` : ''}. Open the Weather Room while online to cache the free 10-day forecast, pollen, AQI, and NWS alerts locally.`;
    return finalize({
      text: reply,
      spokenText: reply,
      usedAi: false,
      topic: 'Cached Weather Forecast',
      actionChips: [{ label: 'Open Weather Room', actionType: { type: 'open-weather' } }],
    });
  }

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
    const reply = `I operate locally on-device here in Pocket PDA and do not carry a live external traffic, sports, or news feed.${solarNote}`;
    return finalize({ text: reply, spokenText: reply, usedAi: false, topic: 'Offline Boundaries' });
  }

  // 8e. Pending Test My Grasp evaluation if user replied directly to prompt
  if (testMyGraspPending) {
    const activeSrc = buildActiveSourceText(deskSnapshot, recentTurns);
    const prevWedMsg = [...recentTurns].reverse().find(m => m.role === 'wednesday');
    if (/teach it back/i.test(lastActiveTopic) || /teach it back/i.test(prevWedMsg?.text || '')) {
      const tb = evaluateTeachItBackOffline(q, activeSrc.label, activeSrc.text, educationStage);
      return finalize({
        text: tb.replyText,
        spokenText: tb.replyText,
        usedAi: false,
        modeLabel: 'On-Device · Teach It Back',
        testMyGraspPending: false,
        topic: activeSrc.label || 'Teach It Back',
        referencedSource: activeSrc.citation || activeSrc.label,
      });
    }
    const evaluated = evaluateGraspOffline(q, activeSrc.label, activeSrc.text, recentAnalogyIds);
    return finalize({
      text: evaluated.text,
      spokenText: evaluated.text,
      usedAi: false,
      testMyGraspPending: false,
      topic: 'Test My Grasp',
      referencedSource: activeSrc.citation || activeSrc.label,
      turnMeta: {
        gear: 'lesson',
        activeConcept: activeSrc.label || 'Test My Grasp',
        usedAnalogyIds: [evaluated.analogyId],
        citedSources: activeSrc.citation ? [activeSrc.citation] : [],
      },
    });
  }

  // 8f. Unified House Algorithm — Desk Context Digest query ("what's on my desk", "desk digest", "where did I leave off")
  if (/\b(what(?:'s| is) on my desk|desk digest|desk summary|where did i leave off|my desk briefing)\b/i.test(lower)) {
    const reply = [
      'Here is your unified live desk briefing across rooms (preserving full privacy on note/journal contents):',
      '',
      deskDigest.summaryText,
    ].join('\n');
    return finalize({
      text: reply,
      spokenText: reply,
      usedAi: false,
      modeLabel: 'On-Device · Desk Context Digest',
      topic: 'Desk Context Digest',
    });
  }

  // 9. Deterministic Local Desk Routing (Strictly Offline Personal Assistant — no cloud/LLM calls)
  const adviceMode = isAdviceRequest(q);
  const memFocus = describeActiveMemoryFocus();
  const hybridBundle = buildWednesdayHybridPromptBundle({
    query: q,
    lang,
    gear,
    educationStage,
    adviceMode,
    deskDigestSummary: deskDigest.summaryText,
    deskBlock: buildSystemDeskContextString(deskSnapshot),
    pdaContext: buildCrossAppContext(store, books, {
      notes: true,
      tasks: true,
      events: true,
      reminders: true,
      books: true,
      contacts: true,
      sessions: true,
    }),
    memFocus,
    memBlock: buildMemoryContextBlock(),
    recentTurns,
    lastActiveTopic,
    lastReferencedSource,
    hasActiveSource: Boolean(deskSnapshot.readerBook || deskSnapshot.activeNote),
  });
  void canUseAi;

  // 9b-meridian. Deterministic Meridian Utility Belt Commands (Unit conversion, Ledger, Habits, Module jumps)
  const meridianHit = await tryRunMeridianCommandForWednesday(q);
  if (meridianHit) {
    return finalize({
      text: meridianHit.text,
      spokenText: meridianHit.text,
      usedAi: false,
      modeLabel: 'Meridian Offline Utility Belt',
      topic: meridianHit.title,
      actionChips: meridianHit.targetView
        ? [{ label: `Open Utility Room (${meridianHit.targetView})`, actionType: { type: 'navigate', target: `/meridian/${meridianHit.targetView}` } }]
        : undefined,
    });
  }

  // 9b. TRACK 1 Instant Arithmetic/Odds vs TRACK 2 Conceptual Math Orthopraxy Coach
  const isGenericNextStepFollowUp = /\b(walk me through the next step|next step|gu[ií]ame en el siguiente paso|guide-moi pour l['’]étape suivante)\b/i.test(q);
  if (
    !isGenericNextStepFollowUp &&
    /\b(solve|factor|quadratic|equation|algebra|geometry|pythagorean|slope|intercept|integral|derivative|logarithm|trigonometry|sine|cosine|proof|theorem|fraction steps|walk me through)\b/i.test(q) &&
    !/\b(odds|moneyline|implied|house edge|parlay)\b/i.test(q)
  ) {
    const mathResp = buildOrthopraxyGuidanceResponse({
      query: q,
      lang,
      isMath: true,
      shelfItems:
        lang === 'es'
          ? [
              '• **Centro de Aprendizaje · Matemáticas** — bases para equilibrar ecuaciones, razones de cambio y geometría.',
              '• **Estudio Alejandría · Pilar 8 y Mesa Cuantitativa** — notación simbólica y reglas de referencia.',
            ]
          : lang === 'fr'
            ? [
                '• **Pôle d’Apprentissage · Mathématiques** — bases pour équilibrer une équation, taux de variation et géométrie.',
                '• **Studio Alexandrie · Pilier 8 & Bureau Quantitatif** — notation symbolique et règles de repère.',
              ]
            : [
                '• **Learning Hub · Mathematics Center** — foundations on balancing equations, rates of change, and geometric proofs.',
                '• **Alexandria Studio · Pillar 8 & Quantitative Desk** — symbolic notation & reference rules.',
              ],
      guidingClue:
        lang === 'es'
          ? 'Primero identifica qué número o letra queremos despejar y mantén ambos lados del signo `=` en equilibrio (como una balanza).'
          : lang === 'fr'
            ? 'Repère d’abord l’inconnue à isoler et garde les deux côtés du signe `=` en équilibre (comme une balance).'
            : 'Name what you are trying to find first, and keep both sides of `=` balanced like a kitchen scale—whatever operation you do to one side, do to the other.',
      patternBridge:
        lang === 'es'
          ? 'Ejemplo concreto: en `2x + 3 = 11`, primero quitamos `3` en ambos lados (`2x = 8`) y luego dividimos entre `2` (`x = 4`). Haz lo mismo paso a paso con tus números.'
          : lang === 'fr'
            ? 'Exemple concret : pour `2x + 3 = 11`, on retire d’abord `3` des deux côtés (`2x = 8`), puis on divise par `2` (`x = 4`). Applique le même geste à ton exercice.'
            : 'Concrete pattern example: for `2x + 3 = 11`, undo the loose `+ 3` on both sides first (`2x = 8`), then undo the `× 2` by dividing both sides by `2` (`x = 4`).',
      outlineSteps:
        lang === 'es'
          ? [
              '1) **Anota Datos y Meta:** Escribe lo que ya sabes y la incógnita exacta.',
              '2) **Un Paso a la Vez:** Deshaz primero sumas/restas sueltas y luego multiplicaciones/divisiones.',
              '3) **Comprueba Sustituyendo:** Mete tu resultado de vuelta en la expresión original para verificar.',
            ]
          : lang === 'fr'
            ? [
                '1) **Données & Objectif :** Note ce que tu connais et l’inconnue cherchée.',
                '2) **Une Étape à la Fois :** Défaits d’abord additions/soustractions, puis multiplications/divisions.',
                '3) **Vérifie par Remplacement :** Remplace ta réponse dans l’équation de départ.',
              ]
            : [
                '1) **State Given & Target:** Write down what you already know and the variable you want.',
                '2) **One Gentle Line at a Time:** Undo loose +/- first, then ×/÷, keeping both sides balanced.',
                '3) **Check by Plug-Back:** Drop your answer back into the original line to see if both sides match.',
              ],
      sourceRef: 'Mathematics Center & Orthopraxy Coach',
    });
    return finalize({
      text: mathResp.text,
      spokenText: mathResp.spokenText,
      usedAi: false,
      modeLabel:
        lang === 'es'
          ? 'Track 2 · Coach de Matemáticas'
          : lang === 'fr'
            ? 'Track 2 · Coach Mathématiques'
            : 'Track 2 · Math Orthopraxy Coach',
      topic: q.slice(0, 60),
      referencedSource: 'Mathematics Center',
      actionChips: mathResp.chips,
    });
  }

  if (!adviceMode && (hybridBundle.intent === 'standalone-math-prob' || hybridBundle.intent === 'sports')) {
    const directOffline = tryOfflineStandaloneMathOrSports(q, hybridBundle.intent, hybridBundle.deepDive, lang);
    if (directOffline) {
      return finalize({
        text: directOffline.text,
        spokenText: directOffline.text,
        usedAi: false,
        modeLabel: hybridBundle.intent === 'sports' ? 'On-Device · Sports Truth-First' : 'On-Device · Direct Math/Odds',
        topic: q.slice(0, 60),
        actionChips: directOffline.chips,
      });
    }
  }
  // 9c. Psychology, Habit Rewiring & Metacognition Coach Snippet (On-Device, Christ-Anchored)
  if (/\b(atomic habits?|habit loop|extinction burst|procrastinat|procrastin|hyperfocus|hiperfoco|adhd|tdah|ocd|toc|looping|bucle|boucle|h\.?a\.?l\.?t\.?|cbt|tcc|defusion|catastrophiz|cognitive shuffl|attention residue|feynman|hábitos? atómicos?|habitudes? atomiques?)\b/i.test(q)) {
    const coachSnippet = buildWednesdayPsychologyCoachSnippet(q, lang);
    if (coachSnippet) {
      const topCard = searchPsychologyCards(q, 1)[0];
      const chipLabel =
        lang === 'es' ? 'Abrir Studio de Calma' : lang === 'fr' ? 'Ouvrir Studio de Sérénité' : 'Open Stillness Studio';
      const modeLbl =
        lang === 'es' ? 'On-Device · Coach de Psicología y Metacognición' : lang === 'fr' ? 'On-Device · Coach Psychologie & Métacognition' : 'On-Device · Psychology & Metacognition Coach';
      return finalize({
        text: coachSnippet,
        spokenText: coachSnippet,
        usedAi: false,
        modeLabel: modeLbl,
        topic: topCard ? topCard.title[lang] : 'Psychology & Habits',
        actionChips: [{ label: chipLabel, actionType: { type: 'open-stillness', door: 'reflect' } }],
      });
    }
  }

  // 10. Personal Reflections & Life-Rhythm Mentor Synthesis + Scripture Counsel (On-Device)
  const mentorTheme = detectPersonalMentorTheme(q);
  if (adviceMode || mentorTheme) {
    const synthesis = buildPersonalMentorSynthesis(q, store, books, now, recentAnalogyIds);
    return finalize({
      text: synthesis.text,
      spokenText: synthesis.text,
      usedAi: false,
      modeLabel: 'On-Device · Gentleman Counsel',
      gear: 'pastoral_brother',
      topic: synthesis.topic,
      actionChips: synthesis.chips,
      turnMeta: {
        gear: 'pastoral_brother',
        activeConcept: synthesis.topic,
        usedAnalogyIds: [synthesis.analogyId],
      },
    });
  }

  // 10b. External/browser LLM disabled — strictly offline personal assistant

  // 11. Structured Turn-2 Offline Follow-up Context Resolution ("walk me through the next step", "unpack that second part", "stress-test that", "simpler")
  if (isFollowUpRequest(norm) || /\b(simpler|make it simpler|even simpler)\b/.test(norm)) {
    const lastWed = [...recentTurns].reverse().find(m => m.role === 'wednesday');
    if (lastWed) {
      if (/\b(walk me through the next step|next step|guiame en el siguiente paso|siguiente paso|guide moi pour l etape suivante|etape suivante)\b/.test(norm)) {
        const topicTitle = lastWed.turnMeta?.activeConcept || lastActiveTopic || (lang === 'es' ? 'tu tema actual' : lang === 'fr' ? 'ton sujet actuel' : 'this topic');
        const simplified = buildFormationLessonReplyWithMeta({
          sourceText: lastWed.text,
          label: topicTitle,
          userQuery: q,
          simplifyMode: true,
          excludeAnalogyIds: recentAnalogyIds,
          educationStage,
          lang,
        });
        const nextStepChipLabel =
          lang === 'es'
            ? 'Guíame en el siguiente paso'
            : lang === 'fr'
              ? 'Guide-moi pour l’étape suivante'
              : 'Walk me through the next step';
        const nextStepChipPrompt =
          lang === 'es'
            ? 'Guíame en el siguiente paso'
            : lang === 'fr'
              ? 'Guide-moi pour l’étape suivante'
              : 'Walk me through the next step';
        const teachBackChipLabel =
          lang === 'es'
            ? 'Explícalo con Tus Palabras'
            : lang === 'fr'
              ? 'Expliquer avec Tes Mots'
              : 'Teach It Back';
        return finalize({
          text: simplified.text,
          spokenText: simplified.text,
          usedAi: false,
          modeLabel:
            lang === 'es'
              ? 'Track 2 · Siguiente Paso Guiado'
              : lang === 'fr'
                ? 'Track 2 · Étape Suivante Guidée'
                : 'Track 2 · Guided Next Step',
          gear: 'lesson',
          topic: lastActiveTopic,
          referencedSource: lastReferencedSource,
          actionChips: [
            { label: nextStepChipLabel, prompt: nextStepChipPrompt },
            { label: teachBackChipLabel, prompt: 'Teach It Back' },
          ],
          turnMeta: {
            gear: 'lesson',
            activeConcept: lastActiveTopic,
            keyPoints: simplified.keyPoints,
            usedAnalogyIds: [simplified.analogyId],
          },
        });
      }
      if (/\b(simpler|make it simpler|even simpler)\b/.test(norm)) {
        const simplified = buildFormationLessonReplyWithMeta({
          sourceText: lastWed.text,
          label: lastWed.turnMeta?.activeConcept || lastActiveTopic || 'Plain-Words Recap',
          userQuery: q,
          simplifyMode: true,
          excludeAnalogyIds: recentAnalogyIds,
          educationStage,
          lang,
        });
        return finalize({
          text: simplified.text,
          spokenText: simplified.text,
          usedAi: false,
          modeLabel: lang === 'es' ? 'Track 2 · Explicación Sencilla' : lang === 'fr' ? 'Track 2 · Explication Simple' : 'On-Device · Simpler Breakdown',
          gear: 'lesson',
          topic: lastActiveTopic,
          referencedSource: lastReferencedSource,
          turnMeta: {
            gear: 'lesson',
            activeConcept: lastActiveTopic,
            keyPoints: simplified.keyPoints,
            usedAnalogyIds: [simplified.analogyId],
          },
        });
      }
      if (/second part/.test(norm)) {
        const metaPoint = lastWed.turnMeta?.keyPoints?.[1];
        const chunks = lastWed.text.split(/\n+/).map(s => s.trim()).filter(Boolean);
        const targetChunk = metaPoint || chunks[1] || chunks[0] || lastWed.text;
        const expanded = buildFormationVolleyReplyWithMeta({
          query: targetChunk,
          deskEvidenceText: targetChunk,
          deskSources: lastWed.turnMeta?.citedSources?.length ? lastWed.turnMeta.citedSources : lastActiveTopic ? [lastActiveTopic] : undefined,
          excludeAnalogyIds: recentAnalogyIds,
        });
        const localMore = runLayer3LocalDeskSearch(targetChunk, store, books);
        const reply = [
          `**Unpacking That Second Point${lastActiveTopic ? ` on ${lastActiveTopic}` : ''}:**`,
          `> ${targetChunk}`,
          '',
          expanded.text,
          localMore ? `\n${localMore.text}` : '',
        ]
          .filter(Boolean)
          .join('\n');
        return finalize({
          text: reply,
          spokenText: reply,
          usedAi: false,
          modeLabel: 'On-Device · Turn-2 Memory',
          topic: lastActiveTopic,
          referencedSource: localMore?.topSource || lastReferencedSource,
          turnMeta: {
            gear: 'volley',
            activeConcept: lastActiveTopic,
            usedAnalogyIds: [expanded.analogyId],
          },
        });
      }
      if (/stress/.test(norm)) {
        const concept = lastWed.turnMeta?.activeConcept || lastActiveTopic || lastWed.text.slice(0, 120);
        const volley = buildFormationVolleyReplyWithMeta({
          query: `Stress-test ${concept}`,
          deskEvidenceText:
            '1. **Hidden Premise Check:** Identify the single assumption sitting quietly beneath the claim.\n2. **Balanced-Extremes Test:** Check whether holding truth alongside mercy avoids both ditches.\n3. **At What Cost? (Peace Studies):** Trace what happens to ordinary neighbors if this idea is practiced daily.',
          deskSources: concept ? [concept] : undefined,
          excludeAnalogyIds: recentAnalogyIds,
        });
        return finalize({
          text: volley.text,
          spokenText: volley.text,
          usedAi: false,
          modeLabel: 'On-Device · Cooperative Stress-Test',
          gear: 'volley',
          topic: lastActiveTopic,
          referencedSource: lastReferencedSource,
          turnMeta: {
            gear: 'volley',
            activeConcept: concept,
            usedAnalogyIds: [volley.analogyId],
          },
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

  // 12. Direct Offline Almanac + 100 House Wonders Golden Orb + Local Desk Search
  const vsNodes = await loadOfflineVerticalSliceNodesAsync();
  const activeTier = normalizeEducationStageToTier(educationStage);
  const orbCtx = {
    modality: (typeof document !== 'undefined' && document.documentElement.getAttribute('data-tinpet-modality') === 'CAR_DESK'
      ? 'CAR_DESK'
      : 'POCKET_PDA') as 'CAR_DESK' | 'POCKET_PDA',
    gear: 'LESSON' as const,
    activeTier,
    guestMode: educationStage === 'kids' || educationStage === 'elem_lower',
    speedMph: 0,
    now: new Date(),
  };

  if (/\b(?:spin(?:\s+the)?\s+golden\s+orb|golden\s+orb|house\s+wonder|random\s+(?:wonder|fun\s*fact))\b/i.test(q) && vsNodes.length > 0) {
    const orbHit = spinGoldenOrb(vsNodes, orbCtx);
    if (orbHit) {
      const n = orbHit.node;
      const plate = n.tierPlates[activeTier] ?? n.tierPlates.UNDERGRAD_TRADE;
      const guided = buildOrthopraxyGuidanceResponse({
        query: n.title,
        lang,
        shelfItems: [
          `• **House Wonder Archive:** ${n.title} (${(n.wonderTheme || n.domain).replace(/_/g, ' ')})`,
          `• **Anchor Principle:** ${n.principleOrScripture}`,
        ],
        guidingClue: `${plate.stealthProbeStep}`,
        patternBridge: plate.lewisAnalogy || `Notice how ${n.title} connects ordered structure with real-world stewardship.`,
        outlineSteps: [
          `1) **Core Anchor:** Trace why "${n.principleOrScripture.slice(0, 88)}..." holds across scales.`,
          '2) **Cross-Check:** Compare this pattern against one chapter in your Library or Scripture.',
          '3) **Your Synthesis:** Write 2 plain-English sentences proving it in your own words.',
        ],
        sourceRef: `House Wonder · ${n.title}`,
      });
      return finalize({
        text: guided.text,
        spokenText: orbHit.spokenText,
        usedAi: false,
        modeLabel:
          lang === 'es'
            ? 'Track 2 · Orbe Dorado Guiado'
            : lang === 'fr'
              ? 'Track 2 · Orbe Dorée Guidée'
              : 'Track 2 · Golden Orb Orthopraxy',
        topic: n.title,
        referencedSource: n.wonderTheme || n.domain,
        actionChips: [
          {
            label: lang === 'es' ? '✦ Girar Orbe de Nuevo' : lang === 'fr' ? '✦ Relancer l’Orbe' : '✦ Spin Golden Orb Again',
            prompt: 'Spin the Golden Orb',
          },
          ...guided.chips,
        ],
      });
    }
  }

  await ensureVaultRagIndex();
  const almanacHit = lookupOfflineAlmanac(q);
  const wonderMatch = vsNodes.length > 0 ? searchBlueLabelNodes(q, vsNodes, orbCtx.guestMode) : null;
  const localHits = runLayer3LocalDeskSearch(q, store, books);
  if (wonderMatch && wonderMatch.score >= 2.25) {
    const n = wonderMatch.node;
    const plate = n.tierPlates[activeTier] ?? n.tierPlates.UNDERGRAD_TRADE;
    const shelfItems = [
      `• **Dossier & Thesis:** ${n.title} — ${n.principleOrScripture}`,
      plate.depthNoteOrSpec ? `• **Reference Spec:** ${plate.depthNoteOrSpec}` : '',
      ...(localHits?.shelfLines?.slice(0, 3) ?? []),
    ].filter(Boolean);
    const guided = buildOrthopraxyGuidanceResponse({
      query: n.title,
      lang,
      shelfItems,
      guidingClue: plate.stealthProbeStep,
      patternBridge: plate.lewisAnalogy || `${n.title} bridges underlying physical/moral order with observable evidence.`,
      sourceRef: localHits?.topSource || n.title,
      bestBookJump: localHits?.bestBookJump,
    });
    return finalize({
      text: guided.text,
      spokenText: composeBlueLabelPlate(n, orbCtx),
      usedAi: false,
      modeLabel:
        lang === 'es'
          ? 'Track 2 · Guía de Estudio'
          : lang === 'fr'
            ? 'Track 2 · Guide d’Étude'
            : 'Track 2 · Orthopraxy Curation',
      topic: n.title,
      referencedSource: localHits?.topSource || n.wonderTheme || n.domain,
      actionChips: guided.chips,
    });
  }
  if (almanacHit || localHits) {
    const shelfItems: string[] = [];
    if (almanacHit) shelfItems.push(`• **Offline Almanac (${almanacHit.source}):** ${almanacHit.answer.replace(/\*\*/g, '')}`);
    if (localHits?.shelfLines) shelfItems.push(...localHits.shelfLines.slice(0, 4));
    else if (localHits) shelfItems.push(localHits.text);

    const isBibleHit = /\b(bible|verse|psalm|proverb|genesis|exodus|matthew|mark|luke|john|romans|corinthians)\b/i.test(q);
    const guided = buildOrthopraxyGuidanceResponse({
      query: q,
      lang,
      isScripture: isBibleHit,
      shelfItems,
      guidingClue:
        lang === 'es'
          ? almanacHit
            ? 'Lee el pasaje principal junto con las pistas arriba: pregúntate qué problema estaba resolviendo primero el autor.'
            : 'Compara los fragmentos arriba: busca la palabra que se repite o la idea puente entre ellos.'
          : lang === 'fr'
            ? almanacHit
              ? 'Lis le passage principal avec les repères ci-dessus : demande-toi à quelle question l’auteur répondait en premier.'
              : 'Compare les extraits ci-dessus : repère le mot qui revient ou le lien entre les deux.'
            : almanacHit
              ? 'Read the primary passage alongside the timeline clues above—ask what problem or question the original author was answering first.'
              : 'Compare the exact shelf passages listed above: spot the repeating term, cause-effect pivot, or structural tension between them.',
      patternBridge:
        lang === 'es'
          ? isBibleHit
            ? 'Ejemplo de lectura: Observa qué dice el texto → qué revela de Cristo → un paso práctico de amor al prójimo hoy.'
            : 'Ejemplo concreto: conecta la definición breve de arriba con algo que ya conoces en la vida diaria.'
          : lang === 'fr'
            ? isBibleHit
              ? 'Exemple de lecture : Observer ce que dit le texte → ce qu’il révèle du Christ → un geste concret aujourd’hui.'
              : 'Exemple concret : relie l’idée ci-dessus à une situation simple du quotidien.'
            : isBibleHit
              ? 'Concrete pattern: trace Observation (what it says) → Christ-centered meaning (what it reveals) → Orthopraxy (one small loving action today).'
              : 'Concrete pattern: connect one repeating idea above to an ordinary everyday example you already know.',
      sourceRef: localHits?.topSource || almanacHit?.source || q.slice(0, 48),
      bestBookJump: localHits?.bestBookJump,
    });
    return finalize({
      text: guided.text,
      spokenText: guided.spokenText,
      usedAi: false,
      modeLabel:
        lang === 'es'
          ? 'Track 2 · Guía de Estudio'
          : lang === 'fr'
            ? 'Track 2 · Guide d’Étude'
            : 'Track 2 · Orthopraxy Curation',
      topic: q.slice(0, 60),
      referencedSource: localHits?.topSource || almanacHit?.source,
      actionChips: guided.chips,
    });
  }

  // 12b. Offline IndexedDB Vault Packs (Full 66-book Bible, Sharded Academic Lexicon, Subject Primers)
  try {
    const exactBible = await lookupOfflineBiblePassage(q);
    if (exactBible) {
      const guided = buildOrthopraxyGuidanceResponse({
        query: exactBible.reference,
        lang,
        isScripture: true,
        shelfItems: [`• **Holy Bible (${exactBible.reference}):** "${exactBible.text}"`],
        guidingClue:
          lang === 'es'
            ? 'Lee 3–5 versículos antes y después de esta línea. ¿Quién habla, a quién y qué paso sencillo sigue?'
            : lang === 'fr'
              ? 'Lis 3 à 5 versets avant et après cette ligne. Qui parle, à qui, et quel geste simple en découle ?'
              : 'Read the surrounding 3–5 verses before and after this line. Who is speaking, to whom, and what gentle everyday step follows?',
        patternBridge:
          lang === 'es'
            ? 'Patrón simple: Observar (qué dice) → Significado en Cristo → Práctica diaria (un paso concreto hoy).'
            : lang === 'fr'
              ? 'Modèle simple : Observer (ce qu’il dit) → Sens en Christ → Pratique (un pas concret aujourd’hui).'
              : 'Concrete pattern: Observation (what it says) → Christ-Centered Meaning (what it reveals) → Orthopraxy (one concrete step today).',
        sourceRef: exactBible.reference,
      });
      return finalize({
        text: guided.text,
        spokenText: `${exactBible.reference}. ${exactBible.text}`,
        usedAi: false,
        modeLabel:
          lang === 'es'
            ? 'Track 2 · Escritura y Práctica'
            : lang === 'fr'
              ? 'Track 2 · Écriture & Pratique'
              : 'Track 2 · Scripture Orthopraxy',
        topic: exactBible.reference,
        referencedSource: exactBible.reference,
        actionChips: guided.chips,
      });
    }

    const vaultLines: string[] = [];
    let topVaultSource: string | undefined;

    const cleanWords = norm.split(/\s+/).filter(w => w.length >= 3 && !STOP_TERMS.has(w));
    if (cleanWords.length > 0 && cleanWords.length <= 3) {
      for (const stem of lemmatizeWord(cleanWords.join(' '))) {
        const lexHit = await lookupOfflineLexiconPack(stem, lang);
        if (lexHit) {
          topVaultSource = lexHit.w;
          vaultLines.push(`• **Lexicon (${lexHit.w}${lexHit.p ? `, ${lexHit.p}` : ''}):** ${lexHit.d}`);
          break;
        }
      }
    }

    const primers = await getAllOfflineSubjectPrimers();
    for (const p of primers) {
      for (const c of p.foundationalConcepts) {
        const hay = `${c.term} ${c.summary} ${c.example}`.toLowerCase();
        if (cleanWords.some(w => hay.includes(w))) {
          topVaultSource ||= p.title;
          vaultLines.push(`• **${p.title} Primer (${c.term}):** ${c.summary}`);
          break;
        }
      }
      if (vaultLines.length >= 3) break;
    }

    const bibleHits = await searchOfflineBiblePack(q, 3);
    for (const bv of bibleHits) {
      topVaultSource ||= bv.reference;
      vaultLines.push(`• **Holy Bible (${bv.reference}):** "${bv.text}"`);
    }

    if (vaultLines.length > 0) {
      const guided = buildOrthopraxyGuidanceResponse({
        query: q,
        lang,
        isScripture: bibleHits.length > 0,
        shelfItems: vaultLines.slice(0, 5),
        guidingClue:
          lang === 'es'
            ? 'Conecta la definición breve arriba con un ejemplo cotidiano que ya entiendas antes de pasar al detalle técnico.'
            : lang === 'fr'
              ? 'Relie d’abord la définition ci-dessus à un exemple concret du quotidien que tu connais déjà.'
              : 'Connect the plain-English clue above to a real-world example you already understand before diving into textbook terms.',
        patternBridge:
          lang === 'es'
            ? 'Ejemplo de patrón: la definición marca la idea base, la guía muestra cómo funciona y el ejemplo cotidiano la fija en tu memoria.'
            : lang === 'fr'
              ? 'Modèle concret : la définition pose la base, le guide montre le mécanisme et l’exemple du quotidien le fixe.'
              : 'Concrete pattern: the definition gives the plain meaning, the primer shows how it works, and one everyday example locks it in.',
        sourceRef: topVaultSource || q.slice(0, 48),
      });
      return finalize({
        text: guided.text,
        spokenText: guided.spokenText,
        usedAi: false,
        modeLabel:
          lang === 'es'
            ? 'Track 2 · Guía del Archivo Local'
            : lang === 'fr'
              ? 'Track 2 · Guide du Coffre Local'
              : 'Track 2 · Vault Orthopraxy Curation',
        topic: q.slice(0, 60),
        referencedSource: topVaultSource,
        actionChips: guided.chips,
      });
    }
  } catch {
    // IndexedDB vault optional fallback
  }

  // Honest "nothing saved in the local library covers that yet" reply with structured PDA actions
  const honestEmpty =
    lang === 'es'
      ? 'No encontré ese pasaje en tu biblioteca local aún, pero cuenta conmigo: puedes guardarlo como nota de estudio, crear una tarjeta o importar un libro.'
      : lang === 'fr'
        ? 'Je n’ai pas encore trouvé ce passage dans ta bibliothèque locale, mais je suis avec toi : tu peux l’enregistrer en note, créer une carte ou importer un livre.'
        : "I didn't find a matching passage in your local library yet, and that's okay—you can save this topic as a study note, build a flashcard, or import a reference book.";

  return finalize({
    text: honestEmpty,
    spokenText: honestEmpty,
    usedAi: false,
    actionChips: [
      {
        label: lang === 'es' ? 'Guardar Nota de Estudio' : lang === 'fr' ? 'Enregistrer en Note' : 'Save as Study Note',
        actionType: { type: 'navigate', target: 'notes' },
      },
      {
        label: lang === 'es' ? 'Crear Tarjeta' : lang === 'fr' ? 'Créer une Carte' : 'Create Flashcard',
        actionType: { type: 'open-academic', tab: 'flashcards' },
      },
      {
        label: lang === 'es' ? 'Importar Libro' : lang === 'fr' ? 'Importer un Livre' : 'Import Reference Book',
        actionType: { type: 'navigate', target: '/library' },
      },
    ],
  });
}

export function buildOrthopraxyGuidanceResponse(params: {
  query: string;
  lang: AppLang;
  shelfItems: string[];
  guidingClue: string;
  patternBridge: string;
  outlineSteps?: string[];
  sourceRef: string;
  bestBookJump?: { bookId: string; title: string; page: number };
  isMath?: boolean;
  isScripture?: boolean;
}): { text: string; spokenText: string; chips: WednesdayActionChip[] } {
  recordOrthopraxyTrail({
    title: params.query.slice(0, 72),
    sourceRef: params.sourceRef,
    bookId: params.bestBookJump?.bookId,
    page: params.bestBookJump?.page,
  });

  const lang = params.lang;
  const warmLead =
    lang === 'es'
      ? 'Cuenta conmigo—vamos paso a paso juntos con calma.'
      : lang === 'fr'
        ? 'Je suis avec toi—avançons ensemble étape par étape.'
        : "I've got your back—let's walk through this together step by step.";

  const outline = params.outlineSteps ?? (
    lang === 'es'
      ? [
          '1) **Idea Central:** ¿Cuál es el punto más sencillo que aparece en la fuente?',
          '2) **Patrón y Ejemplo:** Relaciona una pista de arriba con un ejemplo cotidiano.',
          '3) **Tu Resumen:** Escríbelo en 1 o 2 frases con tus propias palabras.',
        ]
      : lang === 'fr'
        ? [
            '1) **Idée Principale :** Quel est le point le plus simple qui ressort du passage ?',
            '2) **Modèle & Exemple :** Relie un indice ci-dessus à un exemple concret du quotidien.',
            '3) **Ton Résumé :** Résume l’idée en 1 ou 2 phrases simples avec tes mots.',
          ]
        : [
            '1) **First Building Block:** Spot one clear detail from the reading above.',
            '2) **Pattern & Everyday Link:** Connect that detail to the concrete example above.',
            '3) **Your Own Words:** Say or write the takeaway in 1–2 plain sentences.',
          ]
  );

  const headings =
    lang === 'es'
      ? {
          shelf: '**1. ESTANTE CURADO (Dónde Mirar):**',
          clueHeader: '**2. PISTA PREVIA Y EJEMPLO CONCRETO:**',
          clueLabel: 'Pista Previa (En Palabras Sencillas)',
          patternLabel: 'Ejemplo de Patrón Concreto',
          stepsHeader: '**3. PASOS GUIADOS SIN PRESIÓN:**',
          selfCheck: '*Comprobación suave:* ¿Qué parte ya te hace sentido y qué parte quieres que repasemos juntos?',
          workbenchHeader: '**4. PRACTIQUEMOS JUNTOS:**',
          workbenchBody: 'Toca **Guíame en el siguiente paso** si quieres ir más despacio, o elige una herramienta abajo.',
        }
      : lang === 'fr'
        ? {
            shelf: '**1. ÉTAGÈRE GUIDÉE (Où Regarder) :**',
            clueHeader: '**2. INDICE PRÉALABLE & EXEMPLE CONCRET :**',
            clueLabel: 'Indice Préalable (En Mots Simples)',
            patternLabel: 'Exemple Concret de Modèle',
            stepsHeader: '**3. ÉTAPES GUIDÉES EN DOUCEUR :**',
            selfCheck: '*Vérification douce :* Qu’est-ce qui te paraît déjà clair, et quelle partie veux-tu revoir ensemble ?',
            workbenchHeader: '**4. PRATIQUONS ENSEMBLE :**',
            workbenchBody: 'Touche **Guide-moi pour l’étape suivante** pour avancer à ton rythme, ou choisis un outil ci-dessous.',
          }
        : {
            shelf: '**1. CURATED SHELF (Where to Look):**',
            clueHeader: '**2. PLAIN-ENGLISH PRE-TEACH CLUE & CONCRETE PATTERN:**',
            clueLabel: 'Pre-Teach Clue',
            patternLabel: 'Concrete Pattern Example',
            stepsHeader: '**3. GENTLE STEP-BY-STEP GUIDE:**',
            selfCheck: '*Friendly Check-In:* Which piece clicks right away, and where would you like an extra clue?',
            workbenchHeader: '**4. PRACTICE TOGETHER WORKBENCH:**',
            workbenchBody: 'Tap **Walk me through the next step** anytime to go slower, or open a workspace below.',
          };

  const text = [
    warmLead,
    '',
    headings.shelf,
    ...params.shelfItems,
    '',
    headings.clueHeader,
    `• **${headings.clueLabel}:** ${params.guidingClue}`,
    `• **${headings.patternLabel}:** ${params.patternBridge}`,
    '',
    headings.stepsHeader,
    `• ${headings.selfCheck}`,
    ...outline.map(s => `• ${s}`),
    '',
    headings.workbenchHeader,
    headings.workbenchBody,
  ].join('\n');

  const chips: WednesdayActionChip[] = [
    {
      label:
        lang === 'es'
          ? 'Guíame en el siguiente paso'
          : lang === 'fr'
            ? 'Guide-moi pour l’étape suivante'
            : 'Walk me through the next step',
      prompt:
        lang === 'es'
          ? 'Guíame en el siguiente paso'
          : lang === 'fr'
            ? 'Guide-moi pour l’étape suivante'
            : 'Walk me through the next step',
    },
  ];
  if (params.bestBookJump) {
    chips.push({
      label:
        lang === 'es'
          ? `Abrir Pasaje (${params.bestBookJump.title.slice(0, 18)}, p.${params.bestBookJump.page})`
          : lang === 'fr'
            ? `Ouvrir Passage (${params.bestBookJump.title.slice(0, 18)}, p.${params.bestBookJump.page})`
            : `Open Book Passage (${params.bestBookJump.title.slice(0, 18)}, p.${params.bestBookJump.page})`,
      actionType: { type: 'open-book-page', bookId: params.bestBookJump.bookId, page: params.bestBookJump.page },
    });
  } else if (params.isScripture) {
    chips.push({
      label: lang === 'es' ? 'Abrir Santa Biblia' : lang === 'fr' ? 'Ouvrir Sainte Bible' : 'Open Holy Bible',
      actionType: { type: 'open-bible' },
    });
  } else {
    chips.push({
      label: lang === 'es' ? 'Abrir Pilares Alejandría' : lang === 'fr' ? 'Ouvrir Piliers Alexandrie' : 'Open Alexandria Pillars',
      actionType: { type: 'open-alexandria' },
    });
  }
  if (params.isMath) {
    chips.push({
      label: lang === 'es' ? 'Coach de Matemáticas Paso a Paso' : lang === 'fr' ? 'Coach Mathématiques Étape par Étape' : 'Step-by-Step Math Orthopraxy Coach',
      actionType: { type: 'open-math-coach' },
    });
  }
  chips.push(
    {
      label: lang === 'es' ? 'Iniciar Esquema en Notas' : lang === 'fr' ? 'Démarrer Plan dans Notes' : 'Start Outline in Notes',
      actionType: { type: 'navigate', target: 'notes' },
    },
    {
      label: lang === 'es' ? 'Crear Tarjeta Propia' : lang === 'fr' ? 'Créer Ma Carte' : 'Build Own Flashcard',
      actionType: { type: 'open-academic', tab: 'flashcards' },
    },
    {
      label: lang === 'es' ? 'Programar Bloque de Estudio' : lang === 'fr' ? 'Planifier Bloc d’Étude' : 'Schedule Study Block',
      prompt: `schedule Study Block: ${params.query.slice(0, 28)} at 16:00`,
    },
  );

  const spokenText = `${warmLead} ${params.guidingClue}`;
  return { text, spokenText, chips };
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
