import { loadExamGoals, loadFlashcards } from './academic-db';
import { lookupBiblePassage, VERSE_SEEDS } from './bible-prayer';
import { lookupWordOffline } from './dictionary';
import type { AppLang } from './i18n';
import type { Book } from './library-db';
import { lookupOfflineBiblePassage, lookupOfflineLexiconPack, searchOfflineBiblePack, searchOfflineLexiconPack } from './offline-packs';
import type { PdaStore } from './pda-db';
import { loadIndexedBookPages } from './source-notebook';
import { PSYCHOLOGY_CARDS, pickLoc } from './psychology-core';
import { loadWednesdayMemory } from './wednesday-memory';

export type GlobalSearchJumpTarget =
  | { type: 'tab'; tab: 'tasks' | 'calendar' | 'notes' | 'reminders' | 'contacts'; noteId?: string }
  | { type: 'modal'; modal: 'bible' | 'dictionary' | 'learning' | 'academic' | 'office' | 'wednesday' | 'memory' | 'calculator' | 'weather' | 'stillness' | 'settings' | 'system-check' }
  | { type: 'read'; bookId: string; page: number };

export interface GlobalSearchHit {
  id: string;
  badge: string;
  title: string;
  snippet: string;
  target: GlobalSearchJumpTarget;
}

const TOOL_DIRECTORY: Array<{ keywords: string; title: string; snippet: string; target: GlobalSearchJumpTarget }> = [
  { keywords: 'holy bible kjv scripture liturgy prayer reading verses', title: 'Holy Bible & Liturgy', snippet: 'Full 66-book offline KJV reader & Prayer of the Day', target: { type: 'modal', modal: 'bible' } },
  { keywords: 'dictionary thesaurus vocabulary en es fr words define', title: 'Dictionary & Thesaurus', snippet: 'Multi-thousand entry EN/ES/FR offline lexicon', target: { type: 'modal', modal: 'dictionary' } },
  { keywords: 'learning hub math science history philosophy religion english', title: 'Learning Hub (6 Centers)', snippet: 'Offline subject primers, OER & Source Notebook', target: { type: 'modal', modal: 'learning' } },
  { keywords: 'academic studio flashcards sm2 syllabus exam pace citations', title: 'Academic Studio', snippet: 'SM-2 flashcards, exam countdowns & APA/MLA/Chicago', target: { type: 'modal', modal: 'academic' } },
  { keywords: 'office suite spreadsheets slides zip vault docs', title: 'Universal Office Suite & Vault', snippet: 'CSV sheets, slides, ZIP & local file vault', target: { type: 'modal', modal: 'office' } },
  { keywords: 'wednesday companion memory bank offline voice assistant games parlor', title: 'W.E.D.N.E.S.D.A.Y. Companion', snippet: '20-turn desk thread, voice, NLP mentor & 4-game parlor', target: { type: 'modal', modal: 'wednesday' } },
  { keywords: 'calculator math scientific graphing engineering matrix complex business financial tvm programmer hex bin units', title: '6-Mode Offline Calculator', snippet: 'Exact decimal, Sci, Graph, Eng matrix/units, Business TVM & Prog', target: { type: 'modal', modal: 'calculator' } },
  { keywords: 'weather forecast radar nexrad pollen air quality aqi alerts temperature', title: 'Weather & NEXRAD Radar Room', snippet: '10-day forecast, pollen index, AQI, NWS alerts & animated radar', target: { type: 'modal', modal: 'weather' } },
  { keywords: 'stillness meditation breathwork box breathing physiological sigh psychology atomic habits halt shi heng yi 5 hindrances stoic taoist confucian cbt act dbt', title: 'Stillness Studio (Meditate & Psychology)', snippet: 'Guided breath, OLED haptics, 11-branch psychology & habit rewriter', target: { type: 'modal', modal: 'stillness' } },
  { keywords: 'system check diagnostic offline packs storage persistent', title: 'System Check & Vault Health', snippet: 'Offline pack telemetry & 19-module readiness', target: { type: 'modal', modal: 'system-check' } },
];

export async function runGlobalOfflineSearch(
  rawQuery: string,
  store: PdaStore,
  books: Book[],
  lang: AppLang
): Promise<GlobalSearchHit[]> {
  const q = rawQuery.trim();
  if (q.length < 2) return [];
  const low = q.toLowerCase();
  const hits: GlobalSearchHit[] = [];

  // 1. 19-Module Directory Match
  for (const tool of TOOL_DIRECTORY) {
    if (tool.keywords.includes(low) || tool.title.toLowerCase().includes(low)) {
      hits.push({
        id: `tool-${tool.title}`,
        badge: 'Module',
        title: tool.title,
        snippet: tool.snippet,
        target: tool.target,
      });
    }
  }

  // 1b. Stillness & Psychology Vault Cards
  for (const card of PSYCHOLOGY_CARDS) {
    const hay = `${card.title.en} ${card.prompt.en} ${card.tradition} ${card.keywords.join(" ")}`.toLowerCase();
    if (hay.includes(low)) {
      hits.push({
        id: `psy-${card.id}`,
        badge: card.tradition,
        title: pickLoc(card.title, lang),
        snippet: pickLoc(card.prompt, lang).slice(0, 115),
        target: { type: 'modal', modal: 'stillness' },
      });
    }
    if (hits.length >= 16) break;
  }

  // 2. Notes & Journal
  for (const n of store.notes) {
    const hay = `${n.title} ${n.body} ${n.tags.join(' ')}`.toLowerCase();
    if (hay.includes(low)) {
      hits.push({
        id: `note-${n.id}`,
        badge: n.kind === 'journal' ? 'Journal' : 'Note',
        title: n.title,
        snippet: (n.body || '(Handwritten ink note)').replace(/\s+/g, ' ').slice(0, 110),
        target: { type: 'tab', tab: 'notes', noteId: n.id },
      });
    }
    if (hits.length >= 18) break;
  }

  // 3. Indexed PDF / Book Pages + Titles
  for (const b of books) {
    if (`${b.title} ${b.author}`.toLowerCase().includes(low)) {
      hits.push({
        id: `book-${b.id}`,
        badge: 'Library',
        title: b.title,
        snippet: `Page ${b.currentPage}/${b.totalPages}${b.author ? ` · ${b.author}` : ''}`,
        target: { type: 'read', bookId: b.id, page: Math.max(1, b.currentPage) },
      });
    }
    const pages = loadIndexedBookPages(b.id);
    if (pages) {
      let matched = 0;
      for (const p of pages) {
        const idx = p.text.toLowerCase().indexOf(low);
        if (idx >= 0) {
          const start = Math.max(0, idx - 32);
          hits.push({
            id: `pdf-${b.id}-${p.page}`,
            badge: `PDF p.${p.page}`,
            title: b.title,
            snippet: p.text.slice(start, start + 115).replace(/\s+/g, ' '),
            target: { type: 'read', bookId: b.id, page: p.page },
          });
          matched += 1;
          if (matched >= 2) break;
        }
      }
    }
  }

  // 4. Tasks, Calendar, Reminders, Contacts
  for (const t of store.tasks) {
    if (`${t.title} ${t.notes}`.toLowerCase().includes(low)) {
      hits.push({
        id: `task-${t.id}`,
        badge: 'Task',
        title: t.title,
        snippet: `${t.priority.toUpperCase()}${t.dueDate ? ` · Due ${t.dueDate}` : ''}${t.completed ? ' · Done' : ''}`,
        target: { type: 'tab', tab: 'tasks' },
      });
    }
  }
  for (const ev of store.events) {
    if (`${ev.title} ${ev.location} ${ev.notes}`.toLowerCase().includes(low)) {
      hits.push({
        id: `ev-${ev.id}`,
        badge: 'Calendar',
        title: ev.title,
        snippet: `${ev.date} ${ev.startTime}-${ev.endTime}`,
        target: { type: 'tab', tab: 'calendar' },
      });
    }
  }
  for (const r of store.reminders) {
    if (`${r.title} ${r.body}`.toLowerCase().includes(low)) {
      hits.push({
        id: `rem-${r.id}`,
        badge: 'Reminder',
        title: r.title,
        snippet: new Date(r.triggerAt).toLocaleString(),
        target: { type: 'tab', tab: 'reminders' },
      });
    }
  }
  for (const c of store.contacts) {
    if (`${c.name} ${c.org} ${c.roleTag || ''}`.toLowerCase().includes(low)) {
      hits.push({
        id: `contact-${c.id}`,
        badge: 'Contact',
        title: c.name,
        snippet: [c.roleTag, c.org, c.email || c.phone].filter(Boolean).join(' · ') || 'Saved contact',
        target: { type: 'tab', tab: 'contacts' },
      });
    }
  }

  // 5. Flashcards & Exams
  for (const fc of loadFlashcards()) {
    if (`${fc.deck} ${fc.front} ${fc.back}`.toLowerCase().includes(low)) {
      hits.push({
        id: `fc-${fc.id}`,
        badge: 'Flashcard',
        title: fc.front,
        snippet: `${fc.deck}: ${fc.back.slice(0, 95)}`,
        target: { type: 'modal', modal: 'academic' },
      });
      break;
    }
  }
  for (const ex of loadExamGoals()) {
    if (`${ex.title} ${ex.course}`.toLowerCase().includes(low)) {
      hits.push({
        id: `ex-${ex.id}`,
        badge: 'Exam Goal',
        title: ex.title,
        snippet: `Target ${ex.examDate}${ex.course ? ` · ${ex.course}` : ''}`,
        target: { type: 'modal', modal: 'academic' },
      });
    }
  }

  // 6. Wednesday Memory Bank
  for (const mem of loadWednesdayMemory()) {
    if (`${mem.title} ${mem.content}`.toLowerCase().includes(low)) {
      hits.push({
        id: `mem-${mem.id}`,
        badge: 'Memory',
        title: mem.title,
        snippet: mem.content.slice(0, 105),
        target: { type: 'modal', modal: 'memory' },
      });
    }
  }

  // 7. Full 31,102-Verse Offline Bible & Academic Lexicon
  const exactRef = await lookupOfflineBiblePassage(q);
  if (exactRef) {
    hits.unshift({
      id: `bible-exact-${exactRef.reference}`,
      badge: 'Holy Bible',
      title: exactRef.reference,
      snippet: exactRef.text.slice(0, 130),
      target: { type: 'modal', modal: 'bible' },
    });
  } else {
    const seedRef = VERSE_SEEDS.find(v => `${v.reference} ${v.theme} ${v.text}`.toLowerCase().includes(low));
    if (seedRef) {
      hits.push({
        id: `bible-seed-${seedRef.reference}`,
        badge: 'Holy Bible',
        title: seedRef.reference,
        snippet: seedRef.text.slice(0, 120),
        target: { type: 'modal', modal: 'bible' },
      });
    }
    const verseHits = await searchOfflineBiblePack(q, 3);
    for (const vh of verseHits) {
      hits.push({
        id: `bible-vh-${vh.reference}`,
        badge: 'Holy Bible',
        title: vh.reference,
        snippet: vh.text.slice(0, 120),
        target: { type: 'modal', modal: 'bible' },
      });
    }
  }
  // Suppress unused import lint on lookupBiblePassage cleanly if desired
  void lookupBiblePassage;

  const quickWord = lookupWordOffline(q, lang);
  if (quickWord?.meanings[0]?.definitions[0]?.definition) {
    hits.push({
      id: `dict-quick-${quickWord.word}`,
      badge: 'Dictionary',
      title: quickWord.word,
      snippet: quickWord.meanings[0].definitions[0].definition.slice(0, 115),
      target: { type: 'modal', modal: 'dictionary' },
    });
  } else {
    const lexExact = await lookupOfflineLexiconPack(q, lang);
    if (lexExact) {
      hits.push({
        id: `dict-lex-${lexExact.key}`,
        badge: `Dictionary (${lexExact.l.toUpperCase()})`,
        title: lexExact.w,
        snippet: lexExact.d.slice(0, 115),
        target: { type: 'modal', modal: 'dictionary' },
      });
    } else {
      const lexMatches = await searchOfflineLexiconPack(q, lang, 2);
      for (const lm of lexMatches) {
        hits.push({
          id: `dict-m-${lm.key}`,
          badge: `Dictionary (${lm.l.toUpperCase()})`,
          title: lm.w,
          snippet: lm.d.slice(0, 115),
          target: { type: 'modal', modal: 'dictionary' },
        });
      }
    }
  }

  return hits.slice(0, 14);
}
