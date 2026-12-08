import { useMemo, useState } from 'react';
import { BookOpen, Plus, Search, Volume2 } from 'lucide-react';
import { getEducationStageMeta, type EducationStage } from '../lib/pda-db';
import {
  TORAH_613,
  TORAH_CATEGORIES,
  getTorahMitzvahExplanation,
  type TorahCategory,
  type TorahContextKind,
  type TorahPolarity,
} from '../lib/torah-613';
import { useTheme } from '../lib/theme';
import { speakUtterance } from '../lib/voice-service';

interface Torah613TabProps {
  educationStage: EducationStage;
  onOpenReference: (ref: string) => void;
  onSaveToNotes: (title: string, body: string) => void;
  onNotice: (msg: string) => void;
}

export function Torah613Tab({ educationStage, onOpenReference, onSaveToNotes, onNotice }: Torah613TabProps) {
  const { isDark } = useTheme();
  const [query, setQuery] = useState('');
  const [polarity, setPolarity] = useState<'all' | TorahPolarity>('all');
  const [category, setCategory] = useState<'all' | TorahCategory>('all');
  const [ctxFilter, setCtxFilter] = useState<'all' | TorahContextKind>('all');
  const [limit, setLimit] = useState(50);

  const subText = isDark ? 'text-[#a4b2a9]' : 'text-[#5b6d65]';
  const inputCls = isDark
    ? 'border-white/15 bg-black/25 text-[#e6e4d8] placeholder:text-[#7e8f85]'
    : 'border-[#dfd9c7] bg-white text-[#263e37] placeholder:text-[#9aa49d]';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return TORAH_613.filter(m => {
      if (polarity !== 'all' && m.polarity !== polarity) return false;
      if (category !== 'all' && m.category !== category) return false;
      if (ctxFilter !== 'all' && m.contextKind !== ctxFilter) return false;
      if (q.length === 0) return true;
      return `${m.id} ${m.title} ${m.reference} ${m.section} ${m.category}`.toLowerCase().includes(q);
    });
  }, [query, polarity, category, ctxFilter]);

  const visible = filtered.slice(0, limit);
  const stageLabel = getEducationStageMeta(educationStage).shortLabel;
  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-[#45695a]/30 bg-[#45695a]/10 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#2f5d4b] dark:text-[#9ad4b5]">
            Torah · All 613 Commandments (248 Do · 365 Do Not)
          </p>
          <span className="rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[10px] font-bold text-[#2f5d4b] dark:text-[#9ad4b5]">
            Study Level: {stageLabel}
          </span>
        </div>
        <p className={`mt-1 text-[11px] ${subText}`}>
          Full 5-Book catalog (Genesis–Deuteronomy) distinguishing Timeless Moral Principles from Historical Temple/Civic Laws.
        </p>
        <label className="relative mt-2.5 block">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
          <input
            type="search"
            value={query}
            onChange={e => { setQuery(e.target.value); setLimit(50); }}
            placeholder="Search 613 mitzvot (e.g. poor, Sabbath, Leviticus 19, honest)…"
            className={`w-full rounded-full border py-1.5 pl-8 pr-3 text-xs outline-none ${inputCls}`}
          />
        </label>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {([['all', 'All (613)'], ['positive', 'Do (248)'], ['negative', 'Do Not (365)']] as const).map(([k, lbl]) => (
            <button key={k} type="button" onClick={() => { setPolarity(k); setLimit(50); }}
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${polarity === k ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'}`}>
              {lbl}
            </button>
          ))}
          {([['all','All Contexts'],['timeless','Timeless Moral'],['historical','Historical Temple-Era']] as const).map(([k,lbl]) => (
            <button key={k} type="button" onClick={() => { setCtxFilter(k); setLimit(50); }} className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${ctxFilter === k ? 'bg-[#6f5a38] text-white' : 'border border-current/20 opacity-80'}`}>{lbl}</button>
          ))}
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          <button type="button" onClick={() => { setCategory('all'); setLimit(50); }} className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${category === 'all' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-75'}`}>All Topics</button>
          {TORAH_CATEGORIES.map(cat => (
            <button key={cat} type="button" onClick={() => { setCategory(cat); setLimit(50); }} className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${category === cat ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-75'}`}>{cat}</button>
          ))}
        </div>
      </div>
      <p className={`text-[11px] font-semibold ${subText}`}>Showing {visible.length} of {filtered.length} matching commandments</p>
      <div className="space-y-2.5">
        {filtered.length === 0 && (<div className="rounded-2xl border border-current/15 p-4 text-center"><p className={`text-xs ${subText}`}>No commandments match those filters.</p><button type="button" onClick={() => { setQuery(""); setPolarity("all"); setCategory("all"); setCtxFilter("all"); }} className="mt-2 rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white">Reset Filters</button></div>)}
        {visible.map(m => {
          const expl = getTorahMitzvahExplanation(m, educationStage);
          const ctxBadge = m.contextKind === 'timeless' ? 'Timeless Moral / Ethical Principle' : 'Historical Temple-Era / Ancient Civic Law';
          const badgeCls = m.contextKind === 'timeless' ? 'bg-[#45695a]/15 text-[#2f5d4b] dark:text-[#9ad4b5]' : 'bg-[#8a6a38]/15 text-[#6f5327] dark:text-[#e3c28d]';
          return (
            <div key={m.id} className="rounded-2xl border border-current/15 p-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${m.polarity === 'positive' ? 'bg-[#45695a] text-white' : 'border border-current/25 opacity-85'}`}>#{m.id} · {m.polarity === 'positive' ? 'Do' : 'Do Not'}</span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badgeCls}`}>{ctxBadge}</span>
                <span className={`text-[10px] ${subText}`}>{m.category}</span>
              </div>
              <p className="mt-1.5 text-xs font-bold leading-snug">{m.title}</p>
              <p className={`mt-1 text-[11px] leading-relaxed ${subText}`}>{expl}</p>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <button type="button" onClick={() => onOpenReference(m.reference)} className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-2.5 py-1 text-[10px] font-semibold text-white"><BookOpen size={11} /> {m.reference}</button>
                <button type="button" onClick={() => speakUtterance({ text: `Commandment ${m.id}, ${m.reference}. ${m.title}. ${expl}`, lang: 'en', rate: 1, preferMale: true, source: 'bible' })} className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[10px] font-semibold"><Volume2 size={11} /> Listen</button>
                <button type="button" onClick={() => { onSaveToNotes(`Torah #${m.id}: ${m.reference}`, `${m.title}\n\nCategory: ${m.category} (${ctxBadge})\n\n${expl}`); onNotice(`Saved Torah #${m.id} (${m.reference}) to Notes.`); }} className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[10px] font-semibold"><Plus size={11} /> Save</button>
              </div>
            </div>
          );
        })}
      </div>
      {visible.length < filtered.length && (
        <button type="button" onClick={() => setLimit(n => n + 60)} className="w-full rounded-full border border-current/20 py-2 text-xs font-semibold hover:bg-black/5">Show 60 More ({filtered.length - visible.length} remaining)</button>
      )}
    </div>
  );
}
