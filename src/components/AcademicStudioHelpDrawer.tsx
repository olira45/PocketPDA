// ============================================================================
// POCKET PDA — STRENGTHENED ACADEMIC STUDIO HELP & WORKFLOW GUIDE
// Target: src/components/AcademicStudioHelpDrawer.tsx
// ============================================================================

import { useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  FileText,
  GraduationCap,
  HelpCircle,
  Layers,
  Search,
  Sparkles,
  X,
} from 'lucide-react';

export interface AcademicHelpTopic {
  readonly id: string;
  readonly toolName: string;
  readonly category: 'flashcards' | 'planning' | 'citations' | 'notebook' | 'wednesday';
  readonly summary: string;
  readonly steps: readonly string[];
  readonly proTip: string;
  readonly wednesdayPrompt: string;
}

export const ACADEMIC_HELP_TOPICS: readonly AcademicHelpTopic[] = [
  {
    id: 'sm2-flashcards',
    toolName: 'SM-2 Spaced-Repetition Flashcards',
    category: 'flashcards',
    summary: 'Schedules each card right before you forget it using Easy, Good, Hard, or Again ratings.',
    steps: [
      'Create cards manually, import a CSV deck, or generate candidates offline from any Note or Book page.',
      'During review, say or recall the answer aloud before flipping the card.',
      'Rate your recall honestly—cards marked Again reset to short intervals while Easy cards stretch out.',
      'Export any deck back to CSV anytime for backup or sharing.',
    ],
    proTip: 'Keep each card to one atomic question and one crisp answer—broad multi-part cards slow down recall.',
    wednesdayPrompt: 'Quiz me on my weakest flashcards using everyday examples.',
  },
  {
    id: 'syllabus-parser',
    toolName: 'Syllabus Parser & Mon–Sat Pacing',
    category: 'planning',
    summary: 'Extracts assignment deadlines and exam dates into your Tasks and Calendar while respecting Sunday Sabbath hours.',
    steps: [
      'Paste raw syllabus text or drop a syllabus summary into the Syllabus Parser tab.',
      'Preview extracted dates and task titles before committing them to your local store.',
      'Pocket PDA automatically distributes study blocks across Monday–Saturday.',
    ],
    proTip: 'Run System Check after importing a full semester syllabus to verify all reminders armed cleanly.',
    wednesdayPrompt: 'Help me prioritize this week’s syllabus deadlines without burning out.',
  },
  {
    id: 'exam-pace',
    toolName: 'Exam Reading-Pace Calculator',
    category: 'planning',
    summary: 'Calculates exact pages per day needed to finish assigned PDFs before your exam date.',
    steps: [
      'Select a book from your Pocket Library and enter your target exam date.',
      'The calculator divides remaining pages by available Mon–Sat study days.',
      'Use the daily target inside Reader.tsx to stay ahead of cramming.',
    ],
    proTip: 'Aim to finish reading 2–3 days before the exam so your final days are pure recall and practice.',
    wednesdayPrompt: 'Build a 5-day exam review plan from my current reading pace.',
  },
  {
    id: 'citation-builder',
    toolName: 'Academic Citation Builder (MLA, APA, Chicago, BibTeX)',
    category: 'citations',
    summary: 'Formats clean, copy-ready citations offline from book metadata or manual entries.',
    steps: [
      'Pick your style: MLA, APA, Chicago, or BibTeX.',
      'Fill in author, title, publisher, year, edition, or ISBN/DOI (auto-filled when linked to a Library book).',
      'Tap Copy Citation to paste straight into your essay or Document Forge export.',
    ],
    proTip: 'Double-check page numbers when citing direct quotes alongside Source Notebook citations.',
    wednesdayPrompt: 'Check whether my bibliography entry is missing any required fields.',
  },
  {
    id: 'source-notebook',
    toolName: 'Source Notebook (Mini-RAG) & Document Forge',
    category: 'notebook',
    summary: 'Searches strictly inside your uploaded books and notes with page citations, and exports .docx, .pptx, or .pdf packets.',
    steps: [
      'Select the specific books and notes you want included in your study packet.',
      'Ask a focused question to retrieve exact page-cited passages.',
      'Export the synthesized packet to Word (.docx), PowerPoint (.pptx), PDF, or portable offline .HTML.',
    ],
    proTip: 'Pair Source Notebook with the 40,000+ word Academic Lexicon when reading dense philosophy or science texts.',
    wednesdayPrompt: 'Summarize the key arguments from my selected Source Notebook books.',
  },
  {
    id: 'wednesday-gears',
    toolName: 'W.E.D.N.E.S.D.A.Y. Study Gears & Offline NLP',
    category: 'wednesday',
    summary: 'Works 100% offline with zero API key to summarize notes, build quizzes, and run Teach-It-Back checks.',
    steps: [
      'Lesson Gear breaks hard concepts into plain everyday building blocks and asks you to teach it back.',
      'Volley Gear stress-tests your thesis or essay argument before you submit it.',
      'Errand Gear turns natural-language study requests into Tasks and Reminders with 1-tap Undo.',
    ],
    proTip: 'Use "Teach-It-Back" after reading a chapter—explaining an idea simply exposes gaps immediately.',
    wednesdayPrompt: 'Switch to Lesson Gear and let me teach back what I just read.',
  },
];

export interface AcademicWorkflowRecipe {
  readonly title: string;
  readonly duration: string;
  readonly steps: readonly string[];
}

export const ACADEMIC_WORKFLOW_RECIPES: readonly AcademicWorkflowRecipe[] = [
  {
    title: '30-Minute Exam Power Session',
    duration: '30 min',
    steps: [
      '10 min: Clear due SM-2 flashcards.',
      '10 min: Open Source Notebook to verify weak concepts with exact page numbers.',
      '10 min: Run a W.E.D.N.E.S.D.A.Y. Teach-It-Back drill without looking at notes.',
    ],
  },
  {
    title: 'Turn Any PDF Chapter Into a Study Deck',
    duration: '10 min',
    steps: [
      'Open the chapter in Reader.tsx and highlight 5–8 key sentences.',
      'Open Learning Hub → Source Notebook → Generate Offline Flashcards.',
      'Review the previewed cards and save them straight into Academic Studio.',
    ],
  },
];

export interface AcademicStudioHelpDrawerProps {
  isDark?: boolean;
  onClose: () => void;
  onJumpToTab?: (tabId: string) => void;
  onAskWednesday?: (prompt: string) => void;
}

export default function AcademicStudioHelpDrawer({
  isDark = false,
  onClose,
  onJumpToTab,
  onAskWednesday,
}: AcademicStudioHelpDrawerProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | AcademicHelpTopic['category']>('all');

  const visibleTopics = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ACADEMIC_HELP_TOPICS.filter((topic) => {
      if (category !== 'all' && topic.category !== category) return false;
      if (!q) return true;
      return (
        topic.toolName.toLowerCase().includes(q) ||
        topic.summary.toLowerCase().includes(q) ||
        topic.steps.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [query, category]);

  const panelBg = isDark
    ? 'border-white/15 bg-[#16231d] text-[#e6e4d8]'
    : 'border-[#dfd9c7] bg-[#fbfaf4] text-[#263e37]';
  const cardBg = isDark ? 'border-white/12 bg-white/[0.04]' : 'border-[#e4e2d8] bg-white';
  const subText = isDark ? 'text-[#a4b2a9]' : 'text-[#687970]';

  return (
    <div
      data-testid="academic-studio-help-drawer"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6"
    >
      <div className={`flex max-h-[90dvh] w-full max-w-3xl flex-col rounded-3xl border shadow-2xl ${panelBg}`}>
        <div className="flex items-center justify-between gap-2 border-b border-current/12 px-5 py-4">
          <div className="flex items-center gap-2">
            <HelpCircle size={20} className="text-[#45695a]" />
            <div>
              <h2 className="font-display text-lg font-bold">Academic Studio Help &amp; Playbooks</h2>
              <p className={`text-[11px] ${subText}`}>Offline step-by-step guides for every study tool</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Academic Studio Help"
            className="rounded-full border border-current/20 p-2 hover:bg-black/5"
          >
            <X size={16} />
          </button>
        </div>

        <div className="space-y-2.5 border-b border-current/10 px-5 py-3">
          <label className="relative block">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search flashcards, citations, syllabus, Source Notebook…"
              className={`w-full rounded-full border py-2 pl-9 pr-4 text-xs outline-none ${cardBg}`}
            />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['all', 'All Tools'],
                ['flashcards', 'Flashcards'],
                ['planning', 'Syllabus & Pace'],
                ['citations', 'Citations'],
                ['notebook', 'Source Notebook'],
                ['wednesday', 'W.E.D.N.E.S.D.A.Y. Assistant'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setCategory(id)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                  category === id ? 'bg-[#45695a] text-white' : 'border border-current/15 opacity-80'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {ACADEMIC_WORKFLOW_RECIPES.map((rec) => (
              <div key={rec.title} className={`rounded-2xl border p-3.5 ${cardBg}`}>
                <div className="flex items-center justify-between font-bold">
                  <span className="flex items-center gap-1.5"><GraduationCap size={14} className="text-[#45695a]" /> {rec.title}</span>
                  <span className="rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[10px] text-[#45695a]">{rec.duration}</span>
                </div>
                <ol className={`mt-2 list-decimal pl-4 space-y-1 ${subText}`}>
                  {rec.steps.map((st, idx) => (
                    <li key={idx}>{st}</li>
                  ))}
                </ol>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            {visibleTopics.map((topic) => (
              <div key={topic.id} className={`rounded-2xl border p-4 space-y-2 ${cardBg}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold flex items-center gap-1.5">
                    {topic.category === 'flashcards' && <Layers size={14} className="text-[#45695a]" />}
                    {topic.category === 'planning' && <Calendar size={14} className="text-[#45695a]" />}
                    {topic.category === 'citations' && <BookOpen size={14} className="text-[#45695a]" />}
                    {topic.category === 'notebook' && <FileText size={14} className="text-[#45695a]" />}
                    {topic.category === 'wednesday' && <Sparkles size={14} className="text-[#45695a]" />}
                    {topic.toolName}
                  </h3>
                  <div className="flex items-center gap-1.5">
                    {onJumpToTab && (
                      <button
                        type="button"
                        onClick={() => {
                          onJumpToTab(topic.category);
                          onClose();
                        }}
                        className="rounded-full border border-current/20 px-2.5 py-1 text-[10px] font-bold hover:bg-black/5"
                      >
                        Open Tool
                      </button>
                    )}
                    {onAskWednesday && (
                      <button
                        type="button"
                        onClick={() => {
                          onAskWednesday(topic.wednesdayPrompt);
                          onClose();
                        }}
                        className="rounded-full bg-[#45695a] px-2.5 py-1 text-[10px] font-bold text-white"
                      >
                        Ask Wednesday
                      </button>
                    )}
                  </div>
                </div>
                <p className={subText}>{topic.summary}</p>
                <ol className="list-decimal pl-4 space-y-1">
                  {topic.steps.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ol>
                <p className="rounded-xl bg-[#45695a]/10 px-3 py-2 text-[11px]">
                  <strong>Study Tip:</strong> {topic.proTip}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
