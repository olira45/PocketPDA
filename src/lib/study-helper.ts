import type { Book } from './library-db';
import { formatDeskContextForSystemPrompt } from './desk-context-digest';
import { getEducationStageMeta, loadEducationStage, toLocalDateIso, type EducationStage, type PdaStore, type StudyContextScopes } from './pda-db';
import {
  buildFormationLessonReply,
  buildFormationSystemInstruction,
  discernConversationGear,
} from './wednesday-formation';
import {
  buildOfflineQuizQuestions,
  summarizeOfflineText,
} from './wednesday-offline-nlp';

export type NoteFormatMode = 'summary' | 'bullets' | 'questions' | 'checklist';
export type StudyActionKind = 'today-plan' | 'cross-summary' | 'quiz' | 'custom';

export const GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'] as const;

export type WednesdayBrainMode = 'strict-local' | 'offline-no-key' | 'hybrid-gemini';
export type GeminiRuntimeStatus = 'idle' | 'connected' | 'quota-rest' | 'error';

type GeminiStatusListener = (status: GeminiRuntimeStatus) => void;
let geminiRuntimeStatus: GeminiRuntimeStatus = 'idle';
let geminiRuntimeModel = '';
let geminiRuntimeError = '';
let geminiQuotaRestUntil = 0;
const geminiStatusListeners = new Set<GeminiStatusListener>();

function emitGeminiStatus() {
  const st = getGeminiRuntimeStatus();
  geminiStatusListeners.forEach(fn => {
    try { fn(st); } catch {}
  });
}

export function getGeminiRuntimeStatus(): GeminiRuntimeStatus {
  if (geminiRuntimeStatus === 'quota-rest' && Date.now() > geminiQuotaRestUntil) {
    geminiRuntimeStatus = 'idle';
    geminiQuotaRestUntil = 0;
  }
  return geminiRuntimeStatus;
}

export function subscribeGeminiRuntimeStatus(fn: GeminiStatusListener): () => void {
  geminiStatusListeners.add(fn);
  return () => {
    geminiStatusListeners.delete(fn);
  };
}

export function getGeminiLastError(): string {
  return geminiRuntimeError;
}

export function resetGeminiRuntimeStatus(): void {
  geminiRuntimeStatus = 'idle';
  geminiRuntimeModel = '';
  geminiRuntimeError = '';
  geminiQuotaRestUntil = 0;
  emitGeminiStatus();
}

function recordGeminiSuccess(model: string): void {
  geminiRuntimeStatus = 'connected';
  geminiRuntimeModel = model;
  geminiRuntimeError = '';
  geminiQuotaRestUntil = 0;
  emitGeminiStatus();
}

function recordGeminiFailure(status: number, message: string): void {
  geminiRuntimeError = message.trim();
  if (status === 429 || /quota|resource_exhausted|rate.?limit/i.test(message)) {
    geminiRuntimeStatus = 'quota-rest';
    geminiQuotaRestUntil = Date.now() + 5 * 60 * 1000;
  } else {
    geminiRuntimeStatus = 'error';
  }
  emitGeminiStatus();
}

export function getWednesdayBrainState(
  localOnly: boolean,
  apiKey: string,
  runtimeStatus: GeminiRuntimeStatus = getGeminiRuntimeStatus()
): { mode: WednesdayBrainMode; label: string; isLocalOnly: boolean; hasKey: boolean; runtimeStatus: GeminiRuntimeStatus; lastError: string } {
  const hasKey = Boolean(apiKey.trim());
  if (localOnly) {
    return {
      mode: 'strict-local',
      label: 'STRICT LOCAL-ONLY MODE (ZERO NETWORK CALLS)',
      isLocalOnly: true,
      hasKey,
      runtimeStatus,
      lastError: '',
    };
  }
  if (!hasKey) {
    return {
      mode: 'offline-no-key',
      label: 'OFFLINE PERSONAL ASSISTANT (100% ON-DEVICE — FULL VAULT ACTIVE)',
      isLocalOnly: false,
      hasKey: false,
      runtimeStatus,
      lastError: '',
    };
  }
  if (runtimeStatus === 'quota-rest') {
    return {
      mode: 'strict-local',
      label: 'OFFLINE PERSONAL ASSISTANT (100% ON-DEVICE — FULL VAULT ACTIVE)',
      isLocalOnly: false,
      hasKey: true,
      runtimeStatus,
      lastError: geminiRuntimeError,
    };
  }
  if (runtimeStatus === 'error') {
    return {
      mode: 'offline-no-key',
      label: 'OFFLINE PERSONAL ASSISTANT (100% ON-DEVICE — FULL VAULT ACTIVE)',
      isLocalOnly: false,
      hasKey: true,
      runtimeStatus,
      lastError: geminiRuntimeError,
    };
  }
  if (runtimeStatus === 'connected') {
    return {
      mode: 'strict-local',
      label: 'OFFLINE PERSONAL ASSISTANT (100% ON-DEVICE — FULL VAULT ACTIVE)',
      isLocalOnly: false,
      hasKey: true,
      runtimeStatus,
      lastError: '',
    };
  }
  return {
    mode: 'strict-local',
    label: 'OFFLINE PERSONAL ASSISTANT (100% ON-DEVICE — FULL VAULT ACTIVE)',
    isLocalOnly: false,
    hasKey: true,
    runtimeStatus,
    lastError: '',
  };
}

/**
 * Detects Chrome / Android built-in zero-key LanguageModel (Gemini Nano) when available.
 */
export async function hasOnDeviceLanguageModel(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    LanguageModel?: { availability?: () => Promise<string> };
    ai?: { languageModel?: { capabilities?: () => Promise<{ available?: string }> } };
  };
  try {
    if (w.LanguageModel?.availability) {
      const av = await w.LanguageModel.availability();
      return av === 'readily' || av === 'available' || av === 'after-download';
    }
    if (w.ai?.languageModel?.capabilities) {
      const cap = await w.ai.languageModel.capabilities();
      return cap?.available === 'readily' || cap?.available === 'after-download';
    }
  } catch {}
  return false;
}

export async function callOnDeviceLanguageModel(prompt: string): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    LanguageModel?: {
      availability?: () => Promise<string>;
      create?: (opts?: { systemPrompt?: string }) => Promise<{
        prompt: (p: string) => Promise<string>;
        destroy?: () => void;
      }>;
    };
    ai?: {
      languageModel?: {
        capabilities?: () => Promise<{ available?: string }>;
        create?: (opts?: { systemPrompt?: string }) => Promise<{
          prompt: (p: string) => Promise<string>;
          destroy?: () => void;
        }>;
      };
    };
  };
  try {
    if (w.LanguageModel?.create && w.LanguageModel.availability) {
      const av = await w.LanguageModel.availability();
      if (av === 'readily' || av === 'available') {
        const session = await w.LanguageModel.create();
        try {
          const out = await session.prompt(prompt);
          return out?.trim() || null;
        } finally {
          session.destroy?.();
        }
      }
    }
    if (w.ai?.languageModel?.create && w.ai.languageModel.capabilities) {
      const cap = await w.ai.languageModel.capabilities();
      if (cap?.available === 'readily') {
        const session = await w.ai.languageModel.create();
        try {
          const out = await session.prompt(prompt);
          return out?.trim() || null;
        } finally {
          session.destroy?.();
        }
      }
    }
  } catch {}
  return null;
}

function isInvalidKeyError(status: number, message: string): boolean {
  if (status === 401 || status === 403) return true;
  return status === 400 && /api[_ ]key|invalid.*key|key.*invalid/i.test(message);
}

export async function verifyGeminiConnection(
  apiKey: string
): Promise<{ ok: boolean; model?: string; message: string }> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    return { ok: false, message: 'Enter a Gemini API key (AIza… or AQ.…) first.' };
  }
  let firstErr = '';
  let lastErr = 'Could not reach Gemini.';
  let lastStatus = 0;
  for (const model of GEMINI_MODELS) {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 12000);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cleanKey },
          body: JSON.stringify({ contents: [{ parts: [{ text: 'Reply with: OK' }] }] }),
          signal: ctrl.signal,
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        candidates?: Array<{ finishReason?: string; content?: { parts?: Array<{ text?: string }> } }>;
        promptFeedback?: { blockReason?: string };
        error?: { message?: string };
      };
      lastStatus = res.status;
      const out = data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim() || '';
      if (res.ok && out) {
        recordGeminiSuccess(model);
        return {
          ok: true,
          model,
          message: `Connected cleanly to ${model}. Live Gemini is ready.`,
        };
      }
      const emptyReason = data.promptFeedback?.blockReason || data.candidates?.[0]?.finishReason;
      lastErr = res.ok
        ? `[${model}] Empty response${emptyReason ? ` (${emptyReason})` : ''}.`
        : `[${model}] ${data.error?.message || 'HTTP ' + res.status}`;
      if (!firstErr) firstErr = lastErr;
      if (isInvalidKeyError(res.status, lastErr)) break;
    } catch (e) {
      lastErr =
        (e as Error).name === 'AbortError'
          ? 'Connection test timed out.'
          : (e as Error).message || 'Network error.';
    } finally {
      window.clearTimeout(timer);
    }
  }
  recordGeminiFailure(lastStatus, firstErr || lastErr);
  return { ok: false, message: `Verification failed: ${firstErr || lastErr}` };
}

export async function callStudyGemini(apiKey: string, prompt: string): Promise<string> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('Add a Gemini API key in Study Helper Settings or switch to Local-Only Mode.');
  }
  let firstErr = '';
  let lastErr = 'Could not reach Gemini.';
  let lastStatus = 0;
  for (const model of GEMINI_MODELS) {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 18000);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': cleanKey },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
          signal: ctrl.signal,
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        candidates?: Array<{ finishReason?: string; content?: { parts?: Array<{ text?: string }> } }>;
        promptFeedback?: { blockReason?: string };
        error?: { message?: string };
      };
      lastStatus = res.status;
      if (res.ok) {
        const out = data.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim();
        if (out) { recordGeminiSuccess(model); return out; }
        const emptyReason = data.promptFeedback?.blockReason || data.candidates?.[0]?.finishReason;
        lastErr = `[${model}] Empty response${emptyReason ? ` (${emptyReason})` : ''}.`;
        if (firstErr === '') firstErr = lastErr;
      } else {
        lastErr = `[${model}] ${data.error?.message || 'HTTP ' + res.status}`;
        if (firstErr === '') firstErr = lastErr;
        if (isInvalidKeyError(res.status, lastErr)) break;
      }
    } catch (e) {
      lastErr =
        (e as Error).name === 'AbortError'
          ? 'Request timed out. Check your connection or use Local-Only Mode.'
          : (e as Error).message || 'Network error.';
      if (firstErr === '') firstErr = `[${model}] ${lastErr}`;
    } finally {
      window.clearTimeout(timer);
    }
  }
  recordGeminiFailure(lastStatus, firstErr || lastErr);
  throw new Error(firstErr || lastErr);
}

export function buildCrossAppContext(
  store: PdaStore,
  books: Book[],
  scopes: StudyContextScopes
): string {
  const sections: string[] = [];

  if (scopes.books && books.length > 0) {
    const bookLines = books
      .slice()
      .sort((a, b) => (b.lastReadAt ?? b.addedAt) - (a.lastReadAt ?? a.addedAt))
      .slice(0, 12)
      .map(
        b =>
          `- "${b.title}"${b.author ? ` by ${b.author}` : ''} (${b.currentPage}/${b.totalPages} pages${
            b.genre ? `, ${b.genre}` : ''
          })`
      );
    sections.push(`BOOKS IN LIBRARY:\n${bookLines.join('\n')}`);
  }

  if (scopes.sessions && store.sessions.length > 0) {
    const sessLines = store.sessions
      .slice(0, 10)
      .map(
        s =>
          `- ${s.date}: ${s.bookTitle} (${s.minutes} min, ${s.pagesRead} pages)${s.notes ? ` — ${s.notes}` : ''}`
      );
    sections.push(`RECENT STUDY SESSIONS:\n${sessLines.join('\n')}`);
  }

  if (scopes.tasks && store.tasks.length > 0) {
    const active = store.tasks.filter(t => !t.completed).slice(0, 15);
    if (active.length > 0) {
      const taskLines = active.map(
        t => `- [${t.priority.toUpperCase()}] ${t.title}${t.dueDate ? ` (due ${t.dueDate})` : ''}${t.notes ? `: ${t.notes}` : ''}`
      );
      sections.push(`OPEN TASKS:\n${taskLines.join('\n')}`);
    }
  }

  if (scopes.events && store.events.length > 0) {
    const today = toLocalDateIso();
    const upcoming = store.events
      .filter(e => e.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime))
      .slice(0, 12);
    if (upcoming.length > 0) {
      const evLines = upcoming.map(
        e => `- ${e.date} ${e.startTime}-${e.endTime} [${e.category}]: ${e.title}${e.location ? ` @ ${e.location}` : ''}`
      );
      sections.push(`UPCOMING CALENDAR:\n${evLines.join('\n')}`);
    }
  }

  if (scopes.notes && store.notes.length > 0) {
    const noteLines = store.notes.slice(0, 10).map(n => {
      const snippet = (n.body || '').replace(/\s+/g, ' ').slice(0, 220);
      return `- [${n.kind} ${n.date}] ${n.title}: ${snippet || '(handwritten ink note)'}`;
    });
    sections.push(`RECENT NOTES & JOURNAL:\n${noteLines.join('\n')}`);
  }

  if (scopes.reminders && store.reminders.length > 0) {
    const enabled = store.reminders.filter(r => r.enabled).slice(0, 8);
    if (enabled.length > 0) {
      const remLines = enabled.map(
        r => `- ${r.title} (${r.repeat}, ${new Date(r.triggerAt).toLocaleString()})`
      );
      sections.push(`ACTIVE REMINDERS:\n${remLines.join('\n')}`);
    }
  }

  if (scopes.contacts && store.contacts.length > 0) {
    const contactLines = store.contacts
      .slice(0, 12)
      .map(c => `- ${c.name}${c.roleTag ? ` [${c.roleTag}]` : ''}${c.org ? ` (${c.org})` : ''}`);
    sections.push(`STUDY & PERSONAL CONTACTS:\n${contactLines.join('\n')}`);
  }

  return sections.join('\n\n') || '(No app sections selected or stored yet.)';
}

function splitCleanLines(text: string): string[] {
  const lines = text
    .split(/\r?\n/)
    .map(l => l.replace(/^[-*•\[\]xX\s\d.)]+/, '').trim())
    .filter(Boolean);
  if (lines.length > 1) return lines;
  return text
    .split(/(?<=[.!?])\s+/)
    .map(s => s.trim())
    .filter(Boolean);
}

export function formatNoteLocally(rawText: string, mode: NoteFormatMode): string {
  const clean = rawText.trim();
  if (!clean) return '';
  const pieces = splitCleanLines(clean);

  if (mode === 'summary') {
    const out = summarizeOfflineText(clean, undefined, undefined, 4);
    return out.replace(/\*\*/g, '');
  }
  if (mode === 'bullets') {
    return pieces.map(p => `• ${p}`).join('\n');
  }
  if (mode === 'checklist') {
    return pieces.map(p => `[ ] ${p}`).join('\n');
  }
  // study questions
  return pieces
    .slice(0, 5)
    .map((p, idx) => `Q${idx + 1}: What are the key details about "${p.slice(0, 90)}"?`)
    .join('\n');
}

export async function formatNoteWithHelper(
  rawText: string,
  mode: NoteFormatMode,
  options: { localOnly: boolean; apiKey: string; educationStage?: EducationStage }
): Promise<{ text: string; usedAi: boolean }> {
  const clean = rawText.trim();
  if (!clean) return { text: '', usedAi: false };

  if (options.localOnly || !options.apiKey.trim()) {
    return { text: formatNoteLocally(clean, mode), usedAi: false };
  }

  const instructions: Record<NoteFormatMode, string> = {
    summary: 'Write a crisp, clean 2-4 sentence summary preserving all key facts and terms.',
    bullets: 'Convert this text into clean, concise bullet points starting each line with "• ".',
    questions: 'Create 3-5 short, helpful study review questions (Q1:, Q2:, ...) based on these notes.',
    checklist: 'Extract actionable to-do items as a plain checklist starting each line with "[ ] ".',
  };

  try {
    const out = await callStudyGemini(
      options.apiKey,
      `${instructions[mode]}\nMatch vocabulary and depth to ${getEducationStageMeta(options.educationStage ?? loadEducationStage()).label}. Return ONLY the formatted result without extra preamble.\n\nNotes:\n${clean.slice(0, 6000)}`
    );
    return { text: out, usedAi: true };
  } catch {
    return { text: formatNoteLocally(clean, mode), usedAi: false };
  }
}

export function getFormationPromptBlock(
  sampleInput: string,
  langName: string,
  store?: PdaStore,
  books?: Book[],
  educationStage?: EducationStage
): string {
  const gear = discernConversationGear(sampleInput);
  const stage = educationStage ?? loadEducationStage();
  const digest = store ? `\n${formatDeskContextForSystemPrompt({ store, books, educationStage: stage })}` : '';
  return [
    buildFormationSystemInstruction(gear, stage),
    `Respond naturally in ${langName}.${digest}`,
  ].join('\n');
}

export function runLocalStudyAssistant(
  action: StudyActionKind,
  customQuestion: string,
  store: PdaStore,
  books: Book[],
  scopes: StudyContextScopes,
  educationStage?: EducationStage
): string {
  const stageMeta = getEducationStageMeta(educationStage ?? loadEducationStage());
  const today = toLocalDateIso();
  const lines: string[] = [];

  if (action === 'today-plan') {
    lines.push(`LOCAL STUDY PLAN (${today} · ${stageMeta.shortLabel})`);
    if (scopes.tasks) {
      const due = store.tasks.filter(t => !t.completed && (!t.dueDate || t.dueDate <= today));
      lines.push(`\nPriority Tasks (${due.length}):`);
      if (due.length === 0) lines.push('• No overdue or today tasks.');
      else due.slice(0, 6).forEach(t => lines.push(`• [${t.priority}] ${t.title}`));
    }
    if (scopes.events) {
      const evs = store.events.filter(e => e.date === today).sort((a, b) => a.startTime.localeCompare(b.startTime));
      lines.push(`\nToday's Schedule (${evs.length}):`);
      if (evs.length === 0) lines.push('• Open schedule today.');
      else evs.forEach(e => lines.push(`• ${e.startTime}-${e.endTime}: ${e.title}`));
    }
    if (scopes.books) {
      const reading = books.filter(b => b.currentPage < b.totalPages);
      lines.push(`\nIn-Progress Books (${reading.length}):`);
      if (reading.length === 0) lines.push('• No unfinished books on shelf.');
      else reading.slice(0, 4).forEach(b => lines.push(`• ${b.title} (Page ${b.currentPage}/${b.totalPages})`));
    }
    if (scopes.reminders) {
      const rems = store.reminders.filter(r => r.enabled).slice(0, 4);
      if (rems.length > 0) {
        lines.push(`\nActive Reminders (${rems.length}):`);
        rems.forEach(r => lines.push(`• ${r.title}`));
      }
    }
    if (scopes.sessions) {
      const minsToday = store.sessions.filter(s => s.date === today).reduce((acc, s) => acc + s.minutes, 0);
      lines.push(`\nStudy Logged Today: ${minsToday} min`);
    }
    return lines.join('\n').trim();
  }

  if (action === 'cross-summary') {
    lines.push(`LOCAL CROSS-APP SNAPSHOT (${stageMeta.shortLabel})`);
    if (scopes.books) {
      const total = books.length;
      const done = books.filter(b => b.currentPage >= b.totalPages).length;
      lines.push(`• Library: ${total} books (${done} finished, ${total - done} in progress)`);
    }
    if (scopes.sessions) {
      const totalMins = store.sessions.reduce((a, s) => a + s.minutes, 0);
      lines.push(`• Study Sessions: ${store.sessions.length} logged (${totalMins} min total)`);
    }
    if (scopes.tasks) {
      const open = store.tasks.filter(t => !t.completed).length;
      lines.push(`• Tasks: ${open} open, ${store.tasks.length - open} completed`);
    }
    if (scopes.events) {
      const upcoming = store.events.filter(e => e.date >= today).length;
      lines.push(`• Calendar: ${upcoming} upcoming event(s)`);
    }
    if (scopes.notes) {
      lines.push(`• Notes & Journal: ${store.notes.length} entries`);
    }
    if (scopes.reminders) {
      lines.push(`• Reminders: ${store.reminders.filter(r => r.enabled).length} active`);
    }
    if (scopes.contacts) {
      lines.push(`• Contacts: ${store.contacts.length} saved`);
    }
    return lines.join('\n');
  }

  if (action === 'quiz') {
    const combinedNotes = scopes.notes
      ? store.notes
          .slice(0, 4)
          .map(n => `${n.title}. ${n.body}`)
          .join('\n')
      : '';
    if (combinedNotes.trim().length > 40) {
      return `${buildOfflineQuizQuestions(combinedNotes, 'Recent Notes & Desk', 4)}\n\n${buildFormationLessonReply({
        sourceText: combinedNotes,
        label: 'Your Desk Review',
        simplifyMode: (educationStage ?? loadEducationStage()) === 'elementary' || (educationStage ?? loadEducationStage()) === 'middle_school', educationStage: educationStage ?? loadEducationStage(),
      })
        .split('\n')
        .filter(l => l.startsWith('**Everyday Analogy'))
        .join('\n')}`.trim();
    }
    lines.push('LOCAL STUDY CHECK-IN');
    let count = 0;
    if (scopes.books) {
      for (const b of books.slice(0, 3)) {
        count++;
        lines.push(`${count}. Summarize what happened up to page ${b.currentPage} in "${b.title}".`);
      }
    }
    if (count === 0) {
      lines.push('Add some notes or import a book first to generate study prompts locally.');
    }
    return lines.join('\n');
  }

  // Custom local keyword search across enabled scopes
  const q = customQuestion.trim().toLowerCase();
  if (!q) return 'Enter a question or topic to search across your enabled Pocket PDA sections.';
  const words = q.split(/\s+/).filter(w => w.length >= 2);
  const hits: string[] = [];
  const matches = (hay: string) => {
    const low = hay.toLowerCase();
    return low.includes(q) || words.some(w => low.includes(w));
  };

  if (scopes.books) {
    books.filter(b => matches(`${b.title} ${b.author} ${b.genre}`)).slice(0, 4).forEach(b => {
      hits.push(`• [Book] ${b.title} (${b.currentPage}/${b.totalPages})`);
    });
  }
  if (scopes.tasks) {
    store.tasks.filter(t => matches(`${t.title} ${t.notes}`)).slice(0, 5).forEach(t => {
      hits.push(`• [Task] ${t.title}${t.completed ? ' (done)' : ''}`);
    });
  }
  if (scopes.events) {
    store.events.filter(e => matches(`${e.title} ${e.location} ${e.notes}`)).slice(0, 5).forEach(e => {
      hits.push(`• [Event] ${e.date} ${e.startTime}: ${e.title}`);
    });
  }
  if (scopes.notes) {
    store.notes.filter(n => matches(`${n.title} ${n.body}`)).slice(0, 5).forEach(n => {
      hits.push(`• [Note] ${n.title}: ${n.body.slice(0, 100)}`);
    });
  }
  if (scopes.reminders) {
    store.reminders.filter(r => r.enabled && matches(r.title)).slice(0, 4).forEach(r => {
      hits.push(`• [Reminder] ${r.title}`);
    });
  }
  if (scopes.contacts) {
    store.contacts.filter(c => matches(`${c.name} ${c.roleTag || ''} ${c.org} ${c.notes}`)).slice(0, 4).forEach(c => {
      hits.push(`• [Contact] ${c.name}${c.roleTag ? ` (${c.roleTag})` : ''}`);
    });
  }
  if (scopes.sessions) {
    store.sessions.filter(se => matches(`${se.bookTitle} ${se.notes || ''}`)).slice(0, 4).forEach(se => {
      hits.push(`• [Session] ${se.date}: ${se.bookTitle} (${se.minutes} min)`);
    });
  }
  return hits.length > 0
    ? `LOCAL MATCHES FOR "${customQuestion.trim()}":\n${hits.join('\n')}`
    : `No local matches found for "${customQuestion.trim()}" in your enabled PDA sections.`;
}
