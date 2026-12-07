import { useEffect, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { BookOpen, ExternalLink, GraduationCap, NotebookPen, Plus, Sparkles, X } from 'lucide-react';
import type { Book } from '../lib/library-db';
import {
  SUBJECT_CENTERS,
  assignBookToSubject,
  loadSubjectBookMap,
  type SubjectId,
} from '../lib/learning-hub';
import { getOfflineSubjectPrimer, type OfflineSubjectPrimer } from '../lib/offline-packs';
import type { PdaNote } from '../lib/pda-db';
import { parseTextWithCitations } from '../lib/source-notebook';
import { useTheme } from '../lib/theme';
import { setActiveDeskSnapshot } from '../lib/wednesday';
import { extractKeyTermsNlp } from '../lib/wednesday-offline-nlp';
import type { SharePayload } from './ShareSheetModal';
import SourceNotebookPanel from './SourceNotebookPanel';

interface LearningHubModalProps {
  initialSubject?: SubjectId;
  initialView?: 'guide' | 'notebook';
  books: Book[];
  notes: PdaNote[];
  onClose: () => void;
  onSaveToNotes: (title: string, body: string, tags: string[]) => void;
  onAskWednesday: (prompt: string) => void;
  onShare?: (payload: SharePayload) => void;
  onOpenAcademicStudio?: () => void;
}

export default function LearningHubModal({
  initialSubject,
  initialView = 'guide',
  books,
  notes,
  onClose,
  onSaveToNotes,
  onAskWednesday,
  onShare,
  onOpenAcademicStudio,
}: LearningHubModalProps) {
  const { isDark } = useTheme();
  const [, setLocation] = useLocation();
  const [activeId, setActiveId] = useState<SubjectId>(initialSubject || 'math');
  const [centerView, setCenterView] = useState<'guide' | 'notebook'>(initialView);
  const [bookMap, setBookMap] = useState<Record<string, SubjectId>>(loadSubjectBookMap);
  const [drillNote, setDrillNote] = useState('');
  const [primer, setPrimer] = useState<OfflineSubjectPrimer | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getOfflineSubjectPrimer(activeId).then(p => {
      if (!cancelled) setPrimer(p);
    });
    const activeCenter = SUBJECT_CENTERS.find(s => s.id === activeId);
    if (activeCenter) {
      setActiveDeskSnapshot({ activeSubject: { id: activeCenter.id, title: activeCenter.title } });
    }
    return () => {
      cancelled = true;
    };
  }, [activeId]);

  const active = SUBJECT_CENTERS.find(s => s.id === activeId) ?? SUBJECT_CENTERS[0];
  const assignedBooks = books.filter(
    b => bookMap[b.id] === active.id || b.genre.toLowerCase().includes(active.tagSlug) || b.tags.some(t => t.toLowerCase().includes(active.tagSlug))
  );
  const subjectNotes = notes.filter(
    n => n.tags.some(t => t.toLowerCase() === active.tagSlug || t.toLowerCase() === active.id) || n.title.toLowerCase().includes(active.tagSlug)
  );
  const subjectKeyTerms = extractKeyTermsNlp(
    subjectNotes.map(n => `${n.title}. ${n.body}`).join('\n'),
    6
  );
  const subjectCitations = Array.from(
    new Map(
      subjectNotes
        .flatMap(n => parseTextWithCitations(n.body || ''))
        .filter(seg => seg.type === 'citation' && seg.page && seg.bookTitle)
        .map(seg => {
          const target =
            books.find(b => b.title.toLowerCase() === (seg.bookTitle || '').toLowerCase()) ||
            books.find(
              b =>
                b.title.toLowerCase().includes((seg.bookTitle || '').toLowerCase()) ||
                (seg.bookTitle || '').toLowerCase().includes(b.title.toLowerCase())
            );
          return [
            seg.raw,
            { raw: seg.raw, bookId: target?.id, page: seg.page! },
          ] as const;
        })
    ).values()
  );

  const cardCls = isDark
    ? 'border-white/15 bg-[#1b2923] text-[#e6e4d8]'
    : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]';
  const inputCls = isDark
    ? 'border-white/15 bg-black/25 text-[#e6e4d8] placeholder:text-[#7e8f85]'
    : 'border-[#dfd9c7] bg-white text-[#263e37] placeholder:text-[#9aa49d]';
  const subText = isDark ? 'text-[#a4b2a9]' : 'text-[#71817a]';

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={onClose}>
      <div
        onClick={e => e.stopPropagation()}
        className={`landscape-compact-modal flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl border p-4 shadow-2xl sm:rounded-3xl sm:p-5 ${cardCls}`}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <GraduationCap size={20} className="shrink-0 text-[#45695a]" />
            <div className="min-w-0">
              <h2 className="font-display truncate text-lg sm:text-xl">Learning Hub · Six Subject Centers</h2>
              <p className={`truncate text-[10px] ${subText}`}>
                Open-access OER texts, study guides, assigned books &amp; Wednesday drills
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {onOpenAcademicStudio && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAcademicStudio();
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white"
              >
                <Sparkles size={12} /> Academic Studio
              </button>
            )}
            <button type="button" aria-label="Close Learning Hub" onClick={onClose} className="shrink-0 rounded-full p-1.5 hover:bg-black/5">
              <X size={17} />
            </button>
          </div>
        </div>

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {SUBJECT_CENTERS.map(center => (
              <button
                key={center.id}
                type="button"
                onClick={() => setActiveId(center.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  activeId === center.id ? 'text-white shadow-sm' : 'border border-current/20 opacity-80'
                }`}
                style={activeId === center.id ? { backgroundColor: center.color } : undefined}
              >
                {center.shortTitle}
              </button>
            ))}
          </div>
          <div className="flex gap-1 rounded-full border border-current/15 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setCenterView('guide')}
              className={`rounded-full px-2.5 py-1 font-semibold ${centerView === 'guide' ? 'bg-[#45695a] text-white' : 'opacity-75'}`}
            >
              Guide &amp; OER
            </button>
            <button
              type="button"
              data-testid="button-hub-source-notebook"
              onClick={() => setCenterView('notebook')}
              className={`rounded-full px-2.5 py-1 font-semibold ${centerView === 'notebook' ? 'bg-[#45695a] text-white' : 'opacity-75'}`}
            >
              Source Notebook
            </button>
          </div>
        </div>

        {centerView === 'notebook' ? (
          <div className="flex-1 overflow-y-auto pr-0.5">
            <SourceNotebookPanel
              key={active.id}
              books={books}
              defaultSelectedBookIds={assignedBooks.map(b => b.id)}
              notes={subjectNotes.length ? subjectNotes : notes.slice(0, 12)}
              titleHint={`${active.shortTitle} — Source Notebook`}
              isDark={isDark}
              onJumpToBookPage={(bookId, p) => {
                try {
                  sessionStorage.setItem('pocket-jump-page', JSON.stringify({ id: bookId, page: p }));
                } catch {}
                onClose();
                setLocation(`/read/${bookId}`);
              }}
              onShare={payload => {
                if (onShare) onShare(payload);
              }}
              onSaveToNotes={(title, body) => onSaveToNotes(title, body, [active.tagSlug, 'source-notebook'])}
            />
          </div>
        ) : (
        <div className="flex-1 space-y-4 overflow-y-auto pr-0.5 text-xs">
          <div className="rounded-2xl border p-4" style={{ borderColor: `${active.color}55`, backgroundColor: `${active.color}12` }}>
            <h3 className="font-display text-xl" style={{ color: isDark ? '#e6e4d8' : active.color }}>
              {active.title}
            </h3>
            <p className={`mt-0.5 text-xs ${subText}`}>{active.tagline}</p>
            <p className="mt-2 leading-relaxed">{active.starterGuide}</p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {active.topics.map(topic => (
                <span key={topic} className="rounded-full border border-current/15 bg-black/[0.04] px-2.5 py-0.5 text-[10px] font-semibold">
                  {topic}
                </span>
              ))}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {/* Open-Access Resources */}
            <div className="space-y-2 rounded-2xl border border-current/15 p-3.5">
              <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                Open-Access Repositories (OpenStax, LibreTexts, OER, Archives)
              </p>
              <div className="space-y-2">
                {active.resources.map(res => (
                  <a
                    key={res.url}
                    href={res.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-start justify-between gap-2 rounded-xl border border-current/12 p-2.5 no-underline text-inherit hover:bg-black/5"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold">
                        {res.title} <span className="ml-1 rounded-full bg-[#45695a]/15 px-1.5 py-0.5 text-[9px] font-bold text-[#45695a]">{res.provider}</span>
                      </p>
                      <p className={`mt-0.5 text-[11px] ${subText}`}>{res.summary}</p>
                    </div>
                    <ExternalLink size={13} className="mt-0.5 shrink-0 opacity-60" />
                  </a>
                ))}
              </div>
            </div>

            {/* Study Prompts & Quick Note */}
            <div className="space-y-3 rounded-2xl border border-current/15 p-3.5">
              <div>
                <p className={`mb-2 text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                  Wednesday Study Drills &amp; Prompts
                </p>
                <div className="space-y-1.5">
                  {active.prompts.map(p => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        onAskWednesday(`[${active.title}] ${p}`);
                        onClose();
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-current/15 px-3 py-2 text-left text-xs font-medium hover:bg-black/5"
                    >
                      <span>{p}</span>
                      <Sparkles size={13} className="shrink-0 text-[#45695a]" />
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-current/10 pt-2.5">
                <p className={`mb-1.5 text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                  Quick Subject Note ({active.shortTitle})
                </p>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={drillNote}
                    onChange={e => setDrillNote(e.target.value)}
                    placeholder={`Write a ${active.shortTitle} takeaway or formula…`}
                    className={`min-w-0 flex-1 rounded-xl border px-3 py-1.5 text-xs outline-none ${inputCls}`}
                  />
                  <button
                    type="button"
                    disabled={!drillNote.trim()}
                    onClick={() => {
                      onSaveToNotes(`${active.shortTitle}: ${drillNote.trim().slice(0, 36)}`, drillNote.trim(), [active.tagSlug, 'learning']);
                      setDrillNote('');
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#45695a] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-45"
                  >
                    <Plus size={13} /> Save
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Offline Subject Primer (Foundational Concepts, Thinkers, Frameworks & Lenses) */}
          {primer && (
            <div className="space-y-3 rounded-2xl border border-[#45695a]/25 bg-[#45695a]/[0.05] p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#36594d] dark:text-[#b7d6c6]">
                  Offline Subject Primer · Built-In College Reference
                </p>
                <span className={`text-[10px] ${subText}`}>
                  {primer.foundationalConcepts.length} concepts · {primer.keyThinkers.length} thinkers · 100% offline
                </span>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                {primer.foundationalConcepts.map(c => (
                  <div key={c.term} className="rounded-xl border border-current/12 bg-white/60 p-2.5 dark:bg-black/20">
                    <p className="font-semibold">{c.term}</p>
                    <p className={`mt-0.5 text-[11px] leading-relaxed ${subText}`}>{c.summary}</p>
                    <p className="mt-1 text-[10px] italic opacity-75">Ex: {c.example}</p>
                  </div>
                ))}
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-current/12 bg-white/50 p-2.5 dark:bg-black/15">
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider opacity-75">Key Thinkers &amp; Timeline</p>
                  <div className="space-y-1.5">
                    {primer.keyThinkers.map(k => (
                      <p key={k.name} className="text-[11px]">
                        <strong>{k.name}</strong> ({k.era}): {k.contribution}
                      </p>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-current/12 bg-white/50 p-2.5 dark:bg-black/15">
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider opacity-75">
                    Frameworks, Fallacies &amp; Ethical Lenses
                  </p>
                  <div className="space-y-1.5">
                    {primer.primaryFrameworks.map(f => (
                      <p key={f.title} className="text-[11px]">
                        <strong>{f.title}:</strong> {f.steps.join(' -> ')}
                      </p>
                    ))}
                    {primer.logicalFallaciesAndLenses.map(l => (
                      <p key={l.name} className="text-[11px]">
                        <strong>{l.name}:</strong> {l.description} <em>({l.checkQuestion})</em>
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Assigned Books & Subject Notes */}
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2 rounded-2xl border border-current/15 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                  Books in {active.shortTitle} ({assignedBooks.length})
                </p>
                {books.length > 0 && (
                  <select
                    value=""
                    onChange={e => {
                      if (!e.target.value) return;
                      setBookMap(assignBookToSubject(e.target.value, active.id));
                    }}
                    className={`max-w-[170px] rounded-full border px-2.5 py-1 text-[10px] font-semibold outline-none ${inputCls}`}
                  >
                    <option value="">+ Assign a book…</option>
                    {books.map(b => (
                      <option key={b.id} value={b.id}>
                        {b.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              {assignedBooks.length === 0 ? (
                <p className={`py-3 ${subText}`}>Assign books from your Pocket Library shelf to organize this center.</p>
              ) : (
                <div className="space-y-1.5">
                  {assignedBooks.map(b => (
                    <div key={b.id} className="flex items-center justify-between gap-2 rounded-xl border border-current/10 px-3 py-2">
                      <Link href={`/read/${b.id}`} onClick={onClose} className="flex min-w-0 flex-1 items-center gap-2 font-semibold no-underline text-inherit">
                        <BookOpen size={13} className="shrink-0 text-[#45695a]" />
                        <span className="truncate">{b.title}</span>
                      </Link>
                      {bookMap[b.id] === active.id && (
                        <button
                          type="button"
                          onClick={() => setBookMap(assignBookToSubject(b.id, null))}
                          className="text-[10px] opacity-60 hover:opacity-100"
                        >
                          Unassign
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2 rounded-2xl border border-current/15 p-3.5">
              <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                Notes Tagged #{active.tagSlug} ({subjectNotes.length})
              </p>
              {subjectNotes.length === 0 ? (
                <p className={`py-3 ${subText}`}>Save a takeaway above or tag any PDA note with #{active.tagSlug}.</p>
              ) : (
                <div className="space-y-2">
                  {(subjectKeyTerms.length > 0 || subjectCitations.length > 0) && (
                    <div className="rounded-xl border border-[#45695a]/25 bg-[#45695a]/[0.06] p-2 text-[10px]">
                      {subjectKeyTerms.length > 0 && (
                        <p className="leading-relaxed">
                          <strong>Extracted Key Terms:</strong> {subjectKeyTerms.join(' · ')}
                        </p>
                      )}
                      {subjectCitations.length > 0 && (
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          <strong>PDF Citations:</strong>
                          {subjectCitations.map(c =>
                            c.bookId ? (
                              <Link
                                key={c.raw}
                                href={`/read/${c.bookId}`}
                                onClick={onClose}
                                className="rounded bg-[#45695a] px-1.5 py-0.5 text-[10px] font-bold text-white no-underline"
                              >
                                {c.raw}
                              </Link>
                            ) : (
                              <span key={c.raw} className="rounded border border-current/20 px-1.5 py-0.5 text-[10px]">
                                {c.raw}
                              </span>
                            )
                          )}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="space-y-1.5">
                    {subjectNotes.slice(0, 6).map(n => (
                      <div key={n.id} className="rounded-xl border border-current/10 px-3 py-2">
                        <p className="flex items-center gap-1.5 font-semibold">
                          <NotebookPen size={12} className="text-[#45695a]" /> {n.title}
                        </p>
                        {n.body && <p className={`mt-0.5 line-clamp-2 ${subText}`}>{n.body}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
        )}
      </div>
    </div>
  );
}
