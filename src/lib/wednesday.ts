import { getDailyVerse } from './bible-prayer';
import { APP_LANG_LABELS, type AppLang } from './i18n';
import type { Book } from './library-db';
import {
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
import { buildCrossAppContext, callStudyGemini } from './study-helper';
import { hasSpeechEngine, hasSpeechRecognition, speakUtterance } from './voice-service';
import {
  addMemoryEntry,
  buildMemoryContextBlock,
  loadWednesdayPrefs,
} from './wednesday-memory';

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
  | { type: 'enable-prayers' }
  | { type: 'store-updated' };

export interface WednesdayReply {
  text: string;
  spokenText: string;
  action?: WednesdayActionType;
  usedAi: boolean;
  needsClarification?: boolean;
}

export const WEDNESDAY_FULL_NAME =
  'Work-based Engine, Data Networking, Execution System, Disciplined, and Analysis Yielding';

export const WEDNESDAY_ACRONYM = [
  { letter: 'W', word: 'Work-based', detail: 'Task, study, and practical productivity workflows built on daily diligence' },
  { letter: 'E', word: 'Engine', detail: 'On-device core processing library searches, OCR, TTS, and study tools' },
  { letter: 'D', word: 'Data', detail: 'Organized access across books, notes, flashcards, schedules, and files' },
  { letter: 'N', word: 'Networking', detail: 'Connects PDA tabs, citations, contacts, and optional cloud/OER sync' },
  { letter: 'E', word: 'Execution', detail: 'Runs commands, reminders, exports, and drills cleanly on demand' },
  { letter: 'S', word: 'System', detail: 'Unified offline-first Pocket PDA and Android workspace' },
  { letter: 'D', word: 'Disciplined', detail: 'Steady 1%-better daily habits anchored in A Living Faith' },
  { letter: 'A', word: 'Analysis', detail: 'Structured reasoning, source retrieval, and clear synthesis' },
  { letter: 'Y', word: 'Yielding', detail: 'Delivers practical results while honoring human conscience and peace first' },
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

function isAdviceRequest(q: string): boolean {
  return /\b(advice|counsel|struggl|anxious|anxiety|worry|worried|fear|afraid|discourage|angry|forgiv|forgive|decision|decide|confused|discern|pray|purpose|hard time|conflict|relationship|tempt|guilt|hope|peace|lonely|tired|overwhelmed|wisdom|help me through|what should i do|consejo|ayuda|paz|dios|conseil|paix|décision)\b/i.test(
    q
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

export async function runWednesdayCommand(
  rawInput: string,
  options: { lang: AppLang; books: Book[]; store?: PdaStore }
): Promise<WednesdayReply> {
  const q = rawInput.trim();
  const lower = q.toLowerCase();
  const store = options.store ?? loadPdaStore();
  const today = toLocalDateIso();

  if (!q) {
    return {
      text: 'At your service! Please tell me what you would like me to write, schedule, open, look up, or reflect on together.',
      spokenText: 'At your service! How may I help with your studies or your day?',
      usedAi: false,
      needsClarification: true,
    };
  }

  // 1. Direct Command Mode — Navigation & App Opening
  if (/^(make|create|generate|build|export|run|check|open|go to|show|launch|switch to|abre|ir a|ouvre|aller à)\b/i.test(lower) || /\b(system check|self check|self-check|diagnostic|source notebook|slide deck)\b/i.test(lower)) {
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
      return {
        text: 'Opening your grounded Source Notebook & Document Forge (.pptx / .docx / .pdf) inside Learning Hub.',
        spokenText: 'Opening the Source Notebook and Document Forge now.',
        action: { type: 'open-learning', subject, view: 'notebook' },
        usedAi: false,
      };
    }
    if (/(system check|self check|self-check|diagnostic|feature check|status check)/.test(lower)) {
      return {
        text: 'Running Pocket PDA live System Check and feature diagnostic now.',
        spokenText: 'Opening the System Check diagnostic now.',
        action: { type: 'open-system-check' },
        usedAi: false,
      };
    }
    if (/bible|scripture|verse|biblia/.test(lower)) {
      const v = getDailyVerse(today);
      const reply = `Opening the Holy Bible. Today's ${v.arcStep}: ${v.reference} — "${v.text}"`;
      return { text: reply, spokenText: reply, action: { type: 'open-bible' }, usedAi: false };
    }
    if (/academic|flashcard|quiz me|syllabus|exam|pace|citation|class pack|bibliography/.test(lower)) {
      const tab: 'flashcards' | 'syllabus' | 'exams' | 'citations' = /syllabus/.test(lower)
        ? 'syllabus'
        : /exam|pace/.test(lower)
          ? 'exams'
          : /citation|biblio|class pack/.test(lower)
            ? 'citations'
            : 'flashcards';
      return {
        text: `Opening Academic Studio (${tab}).`,
        spokenText: 'Opening Academic Studio now.',
        action: { type: 'open-academic', tab },
        usedAi: false,
      };
    }
    if (/learning|subject|math|english|history|science|philosophy|religio/i.test(lower)) {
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
      return {
        text: `Opening the Learning Hub${subject ? ` (${subject})` : ''}. Ready to study with excellence!`,
        spokenText: 'Opening your Learning Hub now.',
        action: { type: 'open-learning', subject },
        usedAi: false,
      };
    }
    if (/sheet|slide|excel|powerpoint|zip|archive|office|file/.test(lower)) {
      return {
        text: 'Opening Sheets, Slides, ZIP & Universal File Suite.',
        spokenText: 'Opening Sheets, Slides, and ZIP tools.',
        action: { type: 'open-office' },
        usedAi: false,
      };
    }
    if (/dictionary|thesaurus|diccionario|dictionnaire/.test(lower)) {
      return {
        text: 'Opening Dictionary & Thesaurus.',
        spokenText: 'Opening the Dictionary and Thesaurus.',
        action: { type: 'open-dictionary' },
        usedAi: false,
      };
    }
    if (/memory|living faith/.test(lower)) {
      return {
        text: 'Opening your Wednesday Memory Bank.',
        spokenText: 'Opening the Memory Bank.',
        action: { type: 'open-memory' },
        usedAi: false,
      };
    }
    if (/usage|insight|time track/.test(lower)) {
      return {
        text: 'Opening Usage Insights.',
        spokenText: 'Opening Usage Insights.',
        action: { type: 'open-usage' },
        usedAi: false,
      };
    }
    if (/setting|ajust|param/.test(lower)) {
      return {
        text: 'Opening Settings.',
        spokenText: 'Opening Settings.',
        action: { type: 'open-settings' },
        usedAi: false,
      };
    }
    if (/library|books|biblioteca|bibliothèque/.test(lower)) {
      return {
        text: 'Opening Pocket Library.',
        spokenText: 'Opening Pocket Library.',
        action: { type: 'navigate', target: '/library' },
        usedAi: false,
      };
    }
    const tabMatch =
      /task|tarea|tâche/.test(lower) ? 'tasks' :
      /calendar|schedule|agenda|calendrier/.test(lower) ? 'calendar' :
      /note|journal|nota|diario/.test(lower) ? 'notes' :
      /reminder|alarm|recordatorio|rappel/.test(lower) ? 'reminders' :
      /contact|contacto/.test(lower) ? 'contacts' :
      /home|today|inicio|accueil/.test(lower) ? 'today' : '';
    if (tabMatch) {
      return {
        text: `Navigating to ${tabMatch}.`,
        spokenText: `Opening ${tabMatch}.`,
        action: { type: 'navigate', target: tabMatch },
        usedAi: false,
      };
    }
  }

  // 2. Define / Look up word
  const defineMatch = q.match(/^(?:define|meaning of|thesaurus|synonyms? for|look up|definir|définir)\s+(.+)$/i);
  if (defineMatch) {
    const word = defineMatch[1].trim().replace(/[?.!]+$/, '');
    return {
      text: `Looking up "${word}" in ${APP_LANG_LABELS[options.lang].name}.`,
      spokenText: `Looking up ${word}.`,
      action: { type: 'open-dictionary', word },
      usedAi: false,
    };
  }

  // 3. Enable prayer reminders
  if (/enable.*prayer|prayer reminder|turn on prayer/.test(lower)) {
    return {
      text: 'Activating all 5 daily 5-minute-prior prayer reminders anchored in Jesus Christ.',
      spokenText: 'Activating your five daily prayer reminders, each set five minutes prior.',
      action: { type: 'enable-prayers' },
      usedAi: false,
    };
  }

  // 4. Add Task
  const taskMatch = q.match(/^(?:add|create|new|remember to)\s+(?:a\s+)?task(?:\s+to)?\s*:?\s*(.*)$/i);
  if (taskMatch) {
    const title = taskMatch[1].trim();
    if (!title) {
      return {
        text: 'Certainly! What would you like the task to say?',
        spokenText: 'Certainly! What should I name that task?',
        usedAi: false,
        needsClarification: true,
      };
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
    return { text: reply, spokenText: reply, action: { type: 'store-updated' }, usedAi: false };
  }

  // 5. Add Note / Save to Memory
  const memMatch = q.match(/^(?:remember that|save to memory|memorize)\s*:?\s*(.+)$/i);
  if (memMatch) {
    const wPrefs = loadWednesdayPrefs();
    if (!wPrefs.allowWriteMemory) {
      return {
        text: 'Memory writing is currently turned off in your Memory Bank controls. I left it unchanged out of respect for your privacy settings.',
        spokenText: 'Memory writing is currently paused in your settings.',
        usedAi: false,
      };
    }
    const content = memMatch[1].trim();
    addMemoryEntry({
      category: 'preference',
      title: content.slice(0, 48),
      content,
      enabled: true,
      pinned: false,
      source: 'wednesday',
    });
    const reply = `Noted gently in your Memory Bank: "${content}".`;
    return { text: reply, spokenText: reply, usedAi: false };
  }

  const noteMatch = q.match(/^(?:add|write|create|save|take)\s+(?:a\s+)?(?:note|journal)(?:\s+about)?\s*:?\s*(.*)$/i);
  if (noteMatch) {
    const body = noteMatch[1].trim();
    if (!body) {
      return {
        text: 'Gladly! What would you like me to write in your note?',
        spokenText: 'Gladly! What should I write in the note?',
        usedAi: false,
        needsClarification: true,
      };
    }
    const now = Date.now();
    const item: PdaNote = {
      id: crypto.randomUUID(),
      title: body.slice(0, 50),
      body,
      kind: /journal/.test(lower) ? 'journal' : 'note',
      date: today,
      pinned: false,
      tags: ['wednesday'],
      createdAt: now,
      updatedAt: now,
    };
    savePdaStore({ ...store, notes: [item, ...store.notes] });
    const reply = `Saved your note: "${item.title}".`;
    return { text: reply, spokenText: reply, action: { type: 'store-updated' }, usedAi: false };
  }

  // 6. Set Reminder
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
      return {
        text: 'Of course! What would you like me to remind you about, and at what time?',
        spokenText: 'What should I remind you about, and when?',
        usedAi: false,
        needsClarification: true,
      };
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
    return { text: reply, spokenText: reply, action: { type: 'store-updated' }, usedAi: false };
  }

  // 7. Schedule Calendar Event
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
    return { text: reply, spokenText: reply, action: { type: 'store-updated' }, usedAi: false };
  }

  // 8. Daily summary / verse readouts
  if (/today'?s verse|daily verse|verse of the day|read.*verse/.test(lower)) {
    const v = getDailyVerse(today);
    const reply = `${v.arcStep}: ${v.reference} — "${v.text}"\n${v.reflection}`;
    return { text: reply, spokenText: `${v.reference}. ${v.text}. ${v.reflection}`, usedAi: false };
  }

  if (/what.*tasks|my tasks|my schedule|what'?s today|status|summary/.test(lower) && !isAdviceRequest(lower)) {
    const openTasks = store.tasks.filter(t => !t.completed);
    const todayEvs = store.events.filter(e => e.date === today);
    const reply = `You have ${openTasks.length} open task${openTasks.length === 1 ? '' : 's'} and ${todayEvs.length} calendar event${todayEvs.length === 1 ? '' : 's'} today.${openTasks[0] ? ` Top priority: "${openTasks[0].title}".` : ' Everything looks clear and peaceful!'}`;
    return { text: reply, spokenText: reply, usedAi: false };
  }

  // 8b. Warm conversational greetings, check-ins, and appreciation (never canned command list)
  if (/^(howdy|hey|hello|hi|yo|hiya|good morning|good afternoon|good evening|hola|buenos d[ií]as|buenas tardes|bonjour|salut|coucou)[!.,?\s]*$/i.test(lower) ||
      /^(howdy|hey|hello|hi|good morning|good afternoon|good evening)\b.*(wednesday|friend|there|buddy|today)/i.test(lower) ||
      /^(how are you|how's it going|how are things|how do you do|what'?s up|c[oó]mo est[aá]s|comment vas-tu)/i.test(lower)) {
    const hr = new Date().getHours();
    const timeGreeting = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
    const openCount = store.tasks.filter(t => !t.completed).length;
    const v = getDailyVerse(today);
    const reply =
      options.lang === 'es'
        ? `¡Hola, amigo! Qué alegría saludarte hoy. Estoy muy bien y listo para servirte en lo que necesites—ya sea estudiar, organizar tus pendientes (${openCount} abiertos) o conversar sobre "${v.reference}". ¿Cómo te sientes hoy?`
        : options.lang === 'fr'
          ? `Bonjour, mon ami ! C'est un vrai plaisir de te retrouver. Je suis en pleine forme et à ton service—pour tes études, ton organisation (${openCount} tâches ouvertes) ou une réflexion autour de "${v.reference}". Comment vas-tu aujourd'hui ?`
          : `${timeGreeting}, friend! Howdy and welcome—I am doing wonderfully and genuinely glad to be here with you today. You have ${openCount} open task${openCount === 1 ? '' : 's'} on the desk, and today's verse is ${v.reference} (${v.theme}). How is your spirit today, and how may I serve you?`;
    return { text: reply, spokenText: reply, usedAi: false };
  }

  if (/^(thank|thanks|thank you|much obliged|appreciate|gracias|merci)/i.test(lower)) {
    const reply =
      options.lang === 'es'
        ? 'Con mucho gusto, amigo. Siempre es un honor servirte.'
        : options.lang === 'fr'
          ? 'Avec grand plaisir, mon ami. Toujours à ton service.'
          : 'You are most welcome, friend. It is always a privilege to help—just tap whenever you need a hand.';
    return { text: reply, spokenText: reply, usedAi: false };
  }

  if (/^(who are you|what are you|tell me about yourself|quién eres|qui es-tu)/i.test(lower)) {
    const reply =
      `I am W.E.D.N.E.S.D.A.Y. (${WEDNESDAY_FULL_NAME})—your steady study and life companion here in Pocket PDA. I care deeply about honoring your peace, your judgment, and your growth 1% better every day, anchored in Christ and A Living Faith.`;
    return { text: reply, spokenText: reply, usedAi: false };
  }

  // 9. Gemini AI or Local Ethical / Scripture / Living Faith Response
  const studyPrefs = loadStudyPrefs();
  const apiKey = loadGeminiApiKey();
  const adviceMode = isAdviceRequest(q);

  if (!studyPrefs.localOnly && apiKey.trim()) {
    try {
      const pdaContext = buildCrossAppContext(store, options.books, studyPrefs.scopes);
      const memBlock = buildMemoryContextBlock();
      const langName = APP_LANG_LABELS[options.lang].name;
      const systemRules = [
        `You are W.E.D.N.E.S.D.A.Y. (${WEDNESDAY_FULL_NAME}), a Big Hero 6 / Baymax-style companion inside Pocket PDA.`,
        `Manner: energetic, welcoming, loving, caring, helpful, thoughtful, polite, chivalrous, and gentlemanly (mid-20s gentlemanly warmth).`,
        `Ethic (Zeroth & Three Laws): Be deeply careful with both your words and what you place before the user. Avoid harm, speak with dignity and clarity, surface constructive clarity over clutter, and always honor the user's own judgment and conscience without lecturing.`,
        adviceMode
          ? `Advice / Counsel Rule: Anchor your counsel in Scripture centered on Jesus Christ (Lord, Savior, and Redeemer), honoring the unified redemptive arc across both Testaments (including prophets like Isaiah, Jeremiah, Daniel, Elijah, and John the Baptist pointing to and fulfilled in Christ, Matthew 5:17). Pair clear biblical reflection with calm, respectful, practical guidance.`
          : `Respond naturally and warmly like a caring gentlemanly companion—never print a robotic command list unless explicitly asked what commands exist.`,
        `Respond in ${langName}.`,
      ].join('\n');

      const fullPrompt = `${systemRules}\n\nMEMORY BANK (including A Living Faith v3.4):\n${memBlock || '(None)'}\n\nPOCKET PDA CONTEXT:\n${pdaContext}\n\nUSER: ${q}`;
      const answer = await callStudyGemini(apiKey, fullPrompt);
      return {
        text: answer,
        spokenText: answer.replace(/[*#`_]/g, '').slice(0, 600),
        usedAi: true,
      };
    } catch {
      // Graceful fallback below
    }
  }

  if (adviceMode) {
    const counsel = buildLocalScriptureCounsel(q);
    return {
      text: counsel,
      spokenText: counsel,
      usedAi: false,
    };
  }

  // Local Living Faith / Study response
  if (/living faith|irrefutable|63|kierkegaard|tao|orthopraxy|providence|imago dei/.test(lower)) {
    const reply =
      'From A Living Faith (Version 3.4): Orthopraxy means getting 1% better every day, grounding yourself in Jesus as the Living Translation and the Imago Dei in every neighbor, trusting Providence through Second Causes, and filtering both the Art of Peace and the Art of War through Entry #63 — The Art of Love.';
    return { text: reply, spokenText: reply, usedAi: false };
  }

  const v = getDailyVerse(today);
  const conversationalFallback =
    options.lang === 'es'
      ? `Te escucho con atención, amigo. En este momento estoy en modo local sin conexión a Gemini, pero sigo aquí contigo para acompañarte, cuidar tu agenda (${store.tasks.filter(t => !t.completed).length} tareas abiertas) o meditar juntos en "${v.reference}". ¿En qué puedo servirte ahora?`
      : options.lang === 'fr'
        ? `Je t'écoute avec attention, mon ami. Je fonctionne en mode local sans Gemini pour l'instant, mais je reste pleinement à tes côtés pour tes notes, ton organisation ou une réflexion autour de "${v.reference}". Que souhaites-tu explorer ensemble ?`
        : `I hear you, friend, and I am right here with you. I am responding on-device right now, so if you would like to think through "${q}", reflect on today's verse (${v.reference}), or tackle something on your desk (${store.tasks.filter(t => !t.completed).length} open tasks), tell me what matters most to you right now.`;
  return { text: conversationalFallback, spokenText: conversationalFallback, usedAi: false };
}

export function speakWednesdayReply(text: string, lang: AppLang): void {
  const prefs = loadWednesdayPrefs();
  if (!prefs.voiceOutputEnabled || !prefs.autoSpeakResponses) return;
  speakUtterance({
    text: text.replace(/[*#`_]/g, ''),
    lang,
    rate: prefs.voiceRate,
    pitch: prefs.voicePitch,
    preferMale: true,
    source: 'wednesday',
  });
}
