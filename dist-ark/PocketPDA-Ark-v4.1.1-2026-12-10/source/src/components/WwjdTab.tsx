import { useMemo, useState } from 'react';
import { BookOpen, HeartHandshake, Layers, NotebookPen, Plus, Search, Volume2 } from 'lucide-react';
import { createFlashcard, loadFlashcards, saveFlashcards } from '../lib/academic-db';
import { useI18n } from '../lib/i18n';
import { getEducationStageMeta, type EducationStage } from '../lib/pda-db';
import {
  WWJD_COLLECTIONS, WWJD_SITUATIONS, WWJD_TEACHINGS, getGospelLabel,
  getLocalizedWwjdTeaching, getWwjdCollectionLabel, getWwjdSituationLabel,
  getWwjdStudyNote, type WwjdCollection, type WwjdSituation,
} from '../lib/wwjd-teachings';
import { useTheme } from '../lib/theme';
import { speakUtterance } from '../lib/voice-service';

interface WwjdTabProps {
  educationStage: EducationStage;
  onOpenReference: (ref: string) => void;
  onSaveToNotes: (title: string, body: string) => void;
  onReflectInNotes?: (title: string, body: string, tags: string[]) => void;
  onNotice: (msg: string) => void;
}

export function WwjdTab({ educationStage, onOpenReference, onSaveToNotes, onReflectInNotes, onNotice }: WwjdTabProps) {
  const { isDark } = useTheme();
  const { lang, t } = useI18n();
  const [mode, setMode] = useState<'situations' | 'collections'>('situations');
  const [situation, setSituation] = useState<'all' | WwjdSituation>('all');
  const [collection, setCollection] = useState<'all' | WwjdCollection>('all');
  const [gospel, setGospel] = useState<'all' | 'Matthew' | 'Mark' | 'Luke' | 'John'>('all');
  const [query, setQuery] = useState('');

  const subText = isDark ? 'text-[#a4b2a9]' : 'text-[#5b6d65]';
  const inputCls = isDark
    ? 'border-white/15 bg-black/25 text-[#e6e4d8] placeholder:text-[#7e8f85]'
    : 'border-[#dfd9c7] bg-white text-[#263e37] placeholder:text-[#9aa49d]';

  const localizedList = useMemo(
    () => WWJD_TEACHINGS.map(item => ({ raw: item, loc: getLocalizedWwjdTeaching(item, lang) })),
    [lang]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return localizedList.filter(({ raw, loc }) => {
      if (gospel !== 'all' && raw.gospel !== gospel) return false;
      if (mode === 'situations' && situation !== 'all' && raw.situation !== situation) return false;
      if (mode === 'collections') {
        if (raw.collection === null) return false;
        if (collection !== 'all' && raw.collection !== collection) return false;
      }
      if (q.length === 0) return true;
      return `${raw.title} ${loc.title} ${raw.reference} ${loc.reference} ${loc.contextNote} ${loc.coreIdea} ${loc.quoteText || ''} ${loc.situationLabel}`.toLowerCase().includes(q);
    });
  }, [localizedList, mode, situation, collection, gospel, query]);

  const stageLabel = getEducationStageMeta(educationStage).shortLabel;
  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-[#45695a]/30 bg-[#45695a]/10 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#2f5d4b] dark:text-[#9ad4b5]">
            <HeartHandshake size={14} /> {t('wwjdHeader')}
          </p>
          <span className="rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[10px] font-bold text-[#2f5d4b] dark:text-[#9ad4b5]">
            {t('wwjdStudyLevel')} {stageLabel}
          </span>
        </div>
        <p className={`mt-1 text-[11px] ${subText}`}>{t('wwjdSubtitle')}</p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={() => setMode('situations')} className={`rounded-full px-3 py-1 text-[11px] font-semibold ${mode === 'situations' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'}`}>{t('wwjdBySituation')}</button>
          <button type="button" onClick={() => setMode('collections')} className={`rounded-full px-3 py-1 text-[11px] font-semibold ${mode === 'collections' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'}`}>{t('wwjdByCollection')}</button>
        </div>
        <label className="relative mt-2 block">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
          <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={t('wwjdSearchPlaceholder')} className={`w-full rounded-full border py-1.5 pl-8 pr-3 text-xs outline-none ${inputCls}`} />
        </label>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {(['all', 'Matthew', 'Mark', 'Luke', 'John'] as const).map(g => (
            <button key={g} type="button" onClick={() => setGospel(g)} className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${gospel === g ? 'bg-[#6f5a38] text-white' : 'border border-current/20 opacity-80'}`}>
              {g === 'all' ? t('wwjdAllGospels') : getGospelLabel(g, lang)}
            </button>
          ))}
        </div>
        {mode === 'situations' ? (
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <button type="button" onClick={() => setSituation('all')} className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${situation === 'all' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'}`}>{t('wwjdAllTopics')}</button>
            {WWJD_SITUATIONS.map(s => (
              <button key={s} type="button" onClick={() => setSituation(s)} className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${situation === s ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'}`}>{getWwjdSituationLabel(s, lang)}</button>
            ))}
          </div>
        ) : (
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <button type="button" onClick={() => setCollection('all')} className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${collection === 'all' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'}`}>{t('wwjdAllCollections')}</button>
            {WWJD_COLLECTIONS.map(c => (
              <button key={c} type="button" onClick={() => setCollection(c)} className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${collection === c ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'}`}>{getWwjdCollectionLabel(c, lang)}</button>
            ))}
          </div>
        )}
      </div>
      <p className={`text-[11px] font-semibold ${subText}`}>{t('wwjdShowingPrefix')} {filtered.length} {t('wwjdTeachingsSuffix')}</p>
      <div className="space-y-2.5">
        {filtered.length === 0 && (
          <div className="rounded-2xl border border-current/15 p-4 text-center">
            <p className={`text-xs ${subText}`}>{t('wwjdNoMatches')}</p>
            <button type="button" onClick={() => { setQuery(''); setGospel('all'); setSituation('all'); setCollection('all'); }} className="mt-2 rounded-full border border-current/20 px-3 py-1 text-[11px] font-semibold">{t('wwjdClearFilters')}</button>
          </div>
        )}
        {filtered.map(({ raw, loc }) => {
          const note = getWwjdStudyNote(raw, educationStage, lang);
          return (
            <div key={raw.id} className="rounded-2xl border border-current/15 p-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full bg-[#45695a] px-2 py-0.5 text-[10px] font-bold text-white">{loc.situationLabel}</span>
                {loc.collectionLabel && <span className="rounded-full bg-[#6f5a38]/15 px-2 py-0.5 text-[10px] font-semibold text-[#6f5327] dark:text-[#e3c28d]">{loc.collectionLabel}</span>}
                <span className={`text-[10px] font-semibold ${subText}`}>{loc.reference}</span>
              </div>
              <p className="mt-1.5 text-xs font-bold">{loc.title}</p>
              <p className="mt-1 rounded-lg bg-black/[0.04] px-2.5 py-1 text-[11px] font-medium dark:bg-white/[0.06]">{t('wwjdSettingAudience')} {loc.contextNote}</p>
              {loc.quoteText && <p className="mt-1.5 rounded-lg border-l-2 border-[#45695a] bg-[#45695a]/[0.06] px-2.5 py-1.5 text-[11px] italic leading-relaxed">&ldquo;{loc.quoteText}&rdquo;</p>}
              <p className={`mt-1.5 text-[11px] leading-relaxed ${subText}`}>{note}</p>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <button type="button" onClick={() => onOpenReference(raw.reference)} className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-2.5 py-1 text-[10px] font-semibold text-white"><BookOpen size={11} /> {t('wwjdReadPassage')}</button>
                <button type="button" onClick={() => onOpenReference(raw.chapterRef)} className="inline-flex items-center gap-1 rounded-full border border-[#45695a] px-2.5 py-1 text-[10px] font-semibold text-[#2f5d4b] dark:text-[#9ad4b5]">{t('wwjdFullChapter')}</button>
                <button type="button" onClick={() => speakUtterance({ text: `${loc.title}, ${loc.reference}. ${loc.contextNote} ${loc.quoteText || ''} ${note}`, lang, rate: 1, preferMale: true, source: 'bible' })} className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[10px] font-semibold"><Volume2 size={11} /> {t('listen')}</button>
                <button type="button" onClick={() => { onSaveToNotes(`WWJD: ${loc.title} (${loc.reference})`, `${t('wwjdSettingAudience')} ${loc.contextNote}${loc.quoteText ? `\n\n"${loc.quoteText}"` : ''}\n\n${note}`); onNotice(`${t('save')}: ${loc.title}`); }} className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[10px] font-semibold"><Plus size={11} /> {t('saveToNotes')}</button>
                <button
                  type="button"
                  onClick={() => {
                    const card = createFlashcard({
                      deck: 'WWJD Red-Letter',
                      front: `${loc.title} (${loc.reference})`,
                      back: `${loc.coreIdea}${loc.quoteText ? `\n\n"${loc.quoteText}"` : ''}\n${loc.practicalStep}`,
                    });
                    saveFlashcards([card, ...loadFlashcards()]);
                    onNotice(`${t('toFlashcardBtn')}: ${loc.reference}`);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[10px] font-semibold"
                >
                  <Layers size={11} /> {t('toFlashcardBtn')}
                </button>
                {onReflectInNotes && (
                  <button
                    type="button"
                    onClick={() => onReflectInNotes(`Reflection: ${loc.title} (${loc.reference})`, `${loc.quoteText ? `"${loc.quoteText}"\n\n` : ''}${loc.coreIdea}\n\nMy reflection:\n`, ['bible', 'wwjd', 'religion'])}
                    className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1 text-[10px] font-semibold"
                  >
                    <NotebookPen size={11} /> {t('reflectInNotesBtn')}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
