import { useMemo, useState } from 'react';
import { BookOpen, HeartHandshake, Plus, Search, Volume2 } from 'lucide-react';
import { getEducationStageMeta, type EducationStage } from '../lib/pda-db';
import {
  WWJD_COLLECTIONS,
  WWJD_SITUATIONS,
  WWJD_TEACHINGS,
  getWwjdStudyNote,
  type WwjdCollection,
  type WwjdSituation,
} from '../lib/wwjd-teachings';
import { useTheme } from '../lib/theme';
import { speakUtterance } from '../lib/voice-service';

interface WwjdTabProps {
  educationStage: EducationStage;
  onOpenReference: (ref: string) => void;
  onSaveToNotes: (title: string, body: string) => void;
  onNotice: (msg: string) => void;
}

export function WwjdTab({ educationStage, onOpenReference, onSaveToNotes, onNotice }: WwjdTabProps) {
  const { isDark } = useTheme();
  const [mode, setMode] = useState<'situations' | 'collections'>('situations');
  const [situation, setSituation] = useState<'all' | WwjdSituation>('all');
  const [collection, setCollection] = useState<'all' | WwjdCollection>('all');
  const [gospel, setGospel] = useState<'all' | 'Matthew' | 'Mark' | 'Luke' | 'John'>('all');
  const [query, setQuery] = useState('');

  const subText = isDark ? 'text-[#a4b2a9]' : 'text-[#5b6d65]';
  const inputCls = isDark
    ? 'border-white/15 bg-black/25 text-[#e6e4d8] placeholder:text-[#7e8f85]'
    : 'border-[#dfd9c7] bg-white text-[#263e37] placeholder:text-[#9aa49d]';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return WWJD_TEACHINGS.filter(item => {
      if (gospel !== 'all' && item.gospel !== gospel) return false;
      if (mode === 'situations' && situation !== 'all' && item.situation !== situation) return false;
      if (mode === 'collections') {
        if (item.collection === null) return false;
        if (collection !== 'all' && item.collection !== collection) return false;
      }
      if (q.length === 0) return true;
      return `${item.title} ${item.reference} ${item.contextNote} ${item.coreIdea} ${item.situation}`.toLowerCase().includes(q);
    });
  }, [mode, situation, collection, gospel, query]);

  const stageLabel = getEducationStageMeta(educationStage).shortLabel;
  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-[#45695a]/30 bg-[#45695a]/10 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2f5d4b] dark:text-[#9ad4b5]">
            <HeartHandshake size={14} /> WWJD · Jesus&apos;s Teachings Only (Red-Letter)
          </p>
          <span className="rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[10px] font-bold text-[#2f5d4b] dark:text-[#9ad4b5]">
            Study Level: {stageLabel}
          </span>
        </div>
        <p className={`mt-1 text-[11px] ${subText}`}>
          Strictly Jesus&apos;s spoken words across Matthew, Mark, Luke, and John, with audience context and full-chapter access.
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={() => setMode('situations')} className={`rounded-full px-3 py-1 text-[11px] font-semibold ${mode === 'situations' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'}`}>Real-Life Crossroads</button>
          <button type="button" onClick={() => setMode('collections')} className={`rounded-full px-3 py-1 text-[11px] font-semibold ${mode === 'collections' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'}`}>Core Collections</button>
        </div>
        <label className="relative mt-2 block">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
          <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search Jesus teachings (e.g. anger, forgive, Samaritan)…" className={`w-full rounded-full border py-1.5 pl-8 pr-3 text-xs outline-none ${inputCls}`} />
        </label>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {(['all', 'Matthew', 'Mark', 'Luke', 'John'] as const).map(g => (
            <button key={g} type="button" onClick={() => setGospel(g)} className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${gospel === g ? 'bg-[#6f5a38] text-white' : 'border border-current/20 opacity-80'}`}>{g === 'all' ? 'All Gospels' : g}</button>
          ))}
        </div>
        {mode === 'situations' ? (
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <button type="button" onClick={() => setSituation('all')} className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${situation === 'all' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-75'}`}>All Situations</button>
            {WWJD_SITUATIONS.map(s => (
              <button key={s} type="button" onClick={() => setSituation(s)} className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${situation === s ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-75'}`}>{s}</button>
            ))}
          </div>
        ) : (
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <button type="button" onClick={() => setCollection('all')} className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${collection === 'all' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-75'}`}>All Collections</button>
            {WWJD_COLLECTIONS.map(c => (
              <button key={c} type="button" onClick={() => setCollection(c)} className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${collection === c ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-75'}`}>{c}</button>
            ))}
          </div>
        )}
      </div>
      <p className={`text-[11px] font-semibold ${subText}`}>Showing {filtered.length} Red-Letter teachings</p>
      <div className="space-y-2.5">
        {filtered.length === 0 && (<div className="rounded-2xl border border-current/15 p-4 text-center"><p className={`text-xs ${subText}`}>No Red-Letter teachings match those filters.</p><button type="button" onClick={() => { setQuery(""); setGospel("all"); setSituation("all"); setCollection("all"); }} className="mt-2 rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white">Reset Filters</button></div>)}
        {filtered.map(item => {
          const note = getWwjdStudyNote(item, educationStage);
          return (
            <div key={item.id} className="rounded-2xl border border-current/15 p-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-[#45695a] px-2 py-0.5 text-[10px] font-bold text-white">{item.situation}</span>
                {item.collection && <span className="rounded-full bg-[#6f5a38]/15 px-2 py-0.5 text-[10px] font-semibold text-[#6f5327] dark:text-[#e3c28d]">{item.collection}</span>}
                <span className={`text-[10px] font-semibold ${subText}`}>{item.reference}</span>
              </div>
              <p className="mt-1.5 text-xs font-bold">{item.title}</p>
              <p className="mt-1 rounded-lg bg-black/[0.04] px-2.5 py-1 text-[11px] font-medium dark:bg-white/[0.06]">Setting &amp; Audience: {item.contextNote}</p>
              <p className={`mt-1.5 text-[11px] leading-relaxed ${subText}`}>{note}</p>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <button type="button" onClick={() => onOpenReference(item.reference)} className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-2.5 py-1 text-[10px] font-semibold text-white"><BookOpen size={11} /> Read Verse(s)</button>
                <button type="button" onClick={() => onOpenReference(item.chapterRef)} className="inline-flex items-center gap-1 rounded-full border border-[#45695a] px-2.5 py-1 text-[10px] font-semibold text-[#2f5d4b] dark:text-[#9ad4b5]">Read Full Chapter ({item.chapterRef})</button>
                <button type="button" onClick={() => speakUtterance({ text: `${item.title}, ${item.reference}. ${item.contextNote} ${note}`, lang: 'en', rate: 1, preferMale: true, source: 'bible' })} className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[10px] font-semibold"><Volume2 size={11} /> Listen</button>
                <button type="button" onClick={() => { onSaveToNotes(`WWJD: ${item.title} (${item.reference})`, `Setting: ${item.contextNote}\n\n${note}`); onNotice(`Saved "${item.title}" to Notes.`); }} className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[10px] font-semibold"><Plus size={11} /> Save</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
