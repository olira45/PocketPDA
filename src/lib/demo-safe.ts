import type { PdaStore } from './pda-db';

export const DEMO_SAFE_KEY = 'pocket-pda-demo-safe-v1';

export function loadDemoSafeMode(): boolean {
  try {
    return localStorage.getItem(DEMO_SAFE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveDemoSafeMode(enabled: boolean): void {
  try {
    localStorage.setItem(DEMO_SAFE_KEY, enabled ? 'true' : 'false');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pocket-demo-safe-changed', { detail: enabled }));
    }
  } catch {}
}

export function buildDemoSafeOverlayStore(todayIso: string): PdaStore {
  const now = Date.now();
  const baseMorning = new Date(`${todayIso}T09:30:00`).getTime() || now;
  return {
    tasks: [
      {
        id: 'demo-task-1',
        title: 'Finalize RS 305 World Religions reflection outline',
        notes: 'CBU Humanities seminar · 500-word synthesis',
        dueDate: todayIso,
        dueTime: '14:00',
        priority: 'high',
        completed: false,
        createdAt: now - 3600_000,
      },
      {
        id: 'demo-task-2',
        title: 'Review PHIL 210 Virtue Ethics flashcards (15 cards)',
        notes: 'Aristotle & Lasallian habit formation',
        dueDate: todayIso,
        dueTime: '17:00',
        priority: 'medium',
        completed: false,
        createdAt: now - 7200_000,
      },
      {
        id: 'demo-task-3',
        title: 'Drop off Peace Studies group bibliography',
        notes: 'CBU Plough Library Room 204',
        dueDate: todayIso,
        dueTime: '',
        priority: 'low',
        completed: true,
        createdAt: now - 10800_000,
      },
    ],
    events: [
      {
        id: 'demo-evt-1',
        title: 'CBU Showcase Presentation · Pocket PDA Mark III',
        date: todayIso,
        startTime: '10:00',
        endTime: '11:15',
        category: 'study',
        location: 'Christian Brothers University · Buckman Hall',
        notes: 'Live offline-first study & faith companion walkthrough',
        createdAt: now - 14400_000,
      },
      {
        id: 'demo-evt-2',
        title: 'PEACE 201 · Restorative Dialogue Workshop',
        date: todayIso,
        startTime: '13:30',
        endTime: '14:45',
        category: 'study',
        location: 'Thomas Center 112',
        notes: 'Bring annotated syllabus notes',
        createdAt: now - 18000_000,
      },
    ],
    notes: [
      {
        id: 'demo-note-1',
        title: 'RS 305 · Lasallian Education & Peacebuilding',
        body: 'Core Idea: Education works best when plain everyday language meets real human dignity.\n\nKey Pillars:\n- Start with concrete everyday analogies before abstract terms.\n- Protect weekly rest by planning coursework Monday through Saturday.\n- Measure ethical arguments by their real cost to neighbors.',
        kind: 'note',
        date: todayIso,
        pinned: true,
        tags: ['philosophy', 'religion', 'major'],
        displayMode: 'both',
        createdAt: now - 20000_000,
        updatedAt: now - 5000_000,
      },
      {
        id: 'demo-note-2',
        title: `Campus Reflection · ${todayIso}`,
        body: 'Grateful for steady clarity today. Ready to walk through the offline Bible, Palm Folio puzzles, and Academic Studio with classmates and professors.',
        kind: 'journal',
        date: todayIso,
        pinned: false,
        tags: ['religion'],
        displayMode: 'text',
        createdAt: now - 40000_000,
        updatedAt: now - 12000_000,
      },
    ],
    reminders: [
      {
        id: 'demo-rem-1',
        title: 'Quiet 5-Minute Centering Break',
        body: 'Pause between classes and breathe calmly.',
        triggerAt: baseMorning,
        repeat: 'daily',
        enabled: true,
        kind: 'custom',
        createdAt: now - 50000_000,
      },
    ],
    contacts: [
      {
        id: 'demo-con-1',
        name: 'Dr. Rivera (Sample Advisor)',
        org: 'Christian Brothers University',
        roleTag: 'Advisor',
        email: 'advisor@example.edu',
        phone: '(901) 555-0142',
        notes: 'Office hours Tue/Thu 2:00 PM · CBU Sample Entry',
        favorite: true,
        createdAt: now - 60000_000,
      },
      {
        id: 'demo-con-2',
        name: 'Campus Study Group (Sample)',
        org: 'CBU Plough Library',
        roleTag: 'Study Partner',
        email: 'study@example.edu',
        phone: '',
        notes: 'Meets Mon/Wed at Plough Library',
        favorite: false,
        createdAt: now - 65000_000,
      },
    ],
    sessions: [],
  };
}
