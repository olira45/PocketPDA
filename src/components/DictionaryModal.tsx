import { useEffect, useState, type FormEvent } from 'react';
import { BookMarked, CheckSquare, History, Languages, Plus, Search, Sparkles, Volume2, X } from 'lucide-react';
import {
  enrichEntryWithGemini,
  findLanguageEquivalent,
  formatLexicalNoteBody,
  getWordOfTheDay,
  loadWordHistory,
  lookupWord,
  pronounceWord,
  type LexicalEntry,
  type WordHistoryItem,
} from '../lib/dictionary';
import { APP_LANG_LABELS, useI18n, type AppLang } from '../lib/i18n';
import { loadGeminiApiKey, loadStudyPrefs, toLocalDateIso } from '../lib/pda-db';
import { useTheme } from '../lib/theme';

interface DictionaryModalProps {
  initialWord?: string;
  initialLang?: AppLang;
  onClose: () => void;
  onSaveToNotes: (title: string, body: string) => void;
  onInsertIntoCurrentNote?: (text: string) => void;
  onCreateTask?: (word: string, summary: string) => void;
}

export default function DictionaryModal({
  initialWord,
  initialLang,
  onClose,
  onSaveToNotes,
  onInsertIntoCurrentNote,
  onCreateTask,
}: DictionaryModalProps) {
  const { isDark } = useTheme();
  const { lang: appLang, t } = useI18n();
  const [dictLang, setDictLang] = useState<AppLang>(initialLang || appLang);
  const [view, setView] = useState<'lookup' | 'history'>('lookup');
  const [query, setQuery] = useState(initialWord || '');
  const [entry, setEntry] = useState<LexicalEntry | null>(() =>
    initialWord ? null : getWordOfTheDay(toLocalDateIso(), initialLang || appLang)
  );
  const [history, setHistory] = useState<WordHistoryItem[]>(() => loadWordHistory());
  const [busy, setBusy] = useState(false);
  const [enrichBusy, setEnrichBusy] = useState(false);
  const [practiceSentence, setPracticeSentence] = useState('');
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  const apiKey = loadGeminiApiKey();
  const studyPrefs = loadStudyPrefs();
  const canUseGemini = !studyPrefs.localOnly && Boolean(apiKey.trim());

  async function runLookup(word: string, targetLang: AppLang = dictLang) {
    const clean = word.trim();
    if (!clean) return;
    setView('lookup');
    setDictLang(targetLang);
    setQuery(clean);
    setBusy(true);
    setError('');
    setSavedNotice('');
    try {
      const result = await lookupWord(clean, targetLang);
      setEntry(result);
      setHistory(loadWordHistory());
    } catch (e) {
      setError((e as Error).message || 'Could not look up word.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (initialWord) {
      void runLookup(initialWord, initialLang || appLang);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialWord, initialLang]);

  function switchDictLang(nextLang: AppLang) {
    setDictLang(nextLang);
    setError('');
    setSavedNotice('');
    if (query.trim()) {
      void runLookup(query, nextLang);
    } else {
      setEntry(getWordOfTheDay(toLocalDateIso(), nextLang));
      setHistory(loadWordHistory());
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void runLookup(query, dictLang);
  }

  async function runTranslateEquivalent(wordToFind: string = query || entry?.word || '') {
    const clean = wordToFind.trim();
    if (!clean) return;
    setView('lookup');
    setBusy(true);
    setError('');
    setSavedNotice('');
    try {
      const res = await findLanguageEquivalent(clean, dictLang);
      setEntry(res);
      setQuery(res.word);
      setHistory(loadWordHistory());
    } catch (e) {
      setError((e as Error).message || 'Could not find equivalent.');
    } finally {
      setBusy(false);
    }
  }

  async function handleEnrich() {
    if (!entry || !canUseGemini) return;
    setEnrichBusy(true);
    setError('');
    try {
      const updated = await enrichEntryWithGemini(entry, apiKey);
      setEntry(updated);
    } catch (e) {
      setError((e as Error).message || 'Could not enrich with Gemini.');
    } finally {
      setEnrichBusy(false);
    }
  }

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
        className={`flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border p-4 shadow-2xl sm:rounded-3xl sm:p-5 ${cardCls}`}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <BookMarked size={18} className="shrink-0 text-[#45695a]" />
            <div className="min-w-0">
              <h2 className="font-display truncate text-lg">{t('dictTitle')}</h2>
              <p className={`truncate text-[10px] ${subText}`}>{t('dictSubtitle')}</p>
            </div>
          </div>
          <button type="button" aria-label="Close dictionary" onClick={onClose} className="shrink-0 rounded-full p-1.5 hover:bg-black/5">
            <X size={17} />
          </button>
        </div>

        <div className="mb-2.5 flex flex-wrap gap-1.5">
          {(['en', 'es', 'fr'] as AppLang[]).map(code => (
            <button
              key={code}
              type="button"
              onClick={() => switchDictLang(code)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                dictLang === code ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-75'
              }`}
            >
              {APP_LANG_LABELS[code].code} · {APP_LANG_LABELS[code].name}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mb-2.5 flex gap-2">
          <label className="relative min-w-0 flex-1">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder={t('dictPlaceholder')}
              className={`w-full rounded-full border py-2 pl-9 pr-3 text-xs outline-none ${inputCls}`}
            />
          </label>
          <button
            type="submit"
            disabled={busy || !query.trim()}
            className="shrink-0 rounded-full bg-[#45695a] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            {busy ? '…' : t('lookUp')}
          </button>
          {dictLang !== 'en' && (
            <button
              type="button"
              disabled={busy || !query.trim()}
              onClick={() => void runTranslateEquivalent(query)}
              title={`Find ${APP_LANG_LABELS[dictLang].name} equivalent`}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#45695a]/40 px-3 py-2 text-[11px] font-semibold text-[#45695a] disabled:opacity-45"
            >
              <Languages size={13} />
              <span className="hidden sm:inline">Equivalent</span>
            </button>
          )}
        </form>

        <div className="mb-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setView('lookup')}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              view === 'lookup' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-75'
            }`}
          >
            {t('defAndSyn')}
          </button>
          <button
            type="button"
            onClick={() => setView('history')}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
              view === 'history' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-75'
            }`}
          >
            <History size={12} /> {t('recent')} ({history.length})
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto pr-0.5 text-xs">
          {error && (
            <div className="space-y-2 rounded-xl bg-[#fbede7] px-3 py-2.5 text-xs text-[#874c3e]">
              <p>{error}</p>
              {dictLang !== 'en' && query.trim() && (
                <button
                  type="button"
                  onClick={() => void runTranslateEquivalent(query)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1 text-[11px] font-semibold text-white"
                >
                  <Languages size={12} /> Translate / Equivalent in {APP_LANG_LABELS[dictLang].name}
                </button>
              )}
            </div>
          )}
          {savedNotice && <p className="rounded-xl bg-[#45695a]/15 px-3 py-2 text-xs font-semibold text-[#45695a]">{savedNotice}</p>}

          {view === 'history' ? (
            history.length === 0 ? (
              <p className={`py-8 text-center ${subText}`}>Looked-up words and daily words will appear here.</p>
            ) : (
              <div className="space-y-2">
                {history.map((item, idx) => (
                  <button
                    key={`${item.lang}-${item.word}-${item.date}-${idx}`}
                    type="button"
                    onClick={() => void runLookup(item.word, item.lang)}
                    className="block w-full rounded-2xl border border-current/15 p-3 text-left transition hover:bg-black/5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold capitalize">
                        {item.word}{' '}
                        <span className="ml-1 rounded-full bg-current/10 px-1.5 py-0.5 text-[9px] uppercase">
                          {item.lang}
                        </span>
                      </span>
                      <span className={`text-[10px] ${subText}`}>
                        {item.partOfSpeech ? `${item.partOfSpeech} · ` : ''}
                        {item.date}
                      </span>
                    </div>
                    {item.summary && <p className={`mt-1 line-clamp-2 ${subText}`}>{item.summary}</p>}
                  </button>
                ))}
              </div>
            )
          ) : busy ? (
            <p className={`py-10 text-center ${subText}`}>Looking up &ldquo;{query}&rdquo;…</p>
          ) : entry ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-current/15 p-3.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h3 className="font-display text-2xl capitalize">{entry.word}</h3>
                    {entry.phonetic && <span className={`text-xs ${subText}`}>{entry.phonetic}</span>}
                    <button
                      type="button"
                      aria-label={t('listen')}
                      onClick={() => pronounceWord(entry.word, entry.lang, 1)}
                      className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2 py-0.5 text-[10px] font-semibold hover:bg-black/5"
                    >
                      <Volume2 size={11} /> {t('listen')}
                    </button>
                    <button
                      type="button"
                      aria-label={`${t('listen')} ${t('listenSlow')}`}
                      onClick={() => pronounceWord(entry.word, entry.lang, 0.68)}
                      className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2 py-0.5 text-[10px] font-semibold hover:bg-black/5"
                    >
                      0.7x
                    </button>
                  </div>
                </div>
                <span className="rounded-full bg-[#45695a]/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#45695a]">
                  {APP_LANG_LABELS[entry.lang].code} · {entry.source === 'live' ? 'Online' : entry.source === 'cache' ? 'Cached' : 'Desk'}
                </span>
              </div>

              {entry.meanings.map((m, idx) => (
                <div key={`${m.partOfSpeech}-${idx}`} className="space-y-2 rounded-2xl border border-current/15 p-3.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#45695a]">{m.partOfSpeech}</p>
                  <ol className="list-decimal space-y-1.5 pl-4">
                    {m.definitions.map((d, dIdx) => (
                      <li key={dIdx} className="leading-relaxed">
                        <span>{d.definition}</span>
                        {d.example && <p className={`mt-0.5 italic ${subText}`}>&ldquo;{d.example}&rdquo;</p>}
                      </li>
                    ))}
                  </ol>
                  {m.synonyms.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1 pt-1">
                      <span className={`mr-1 text-[10px] font-bold uppercase ${subText}`}>{t('synonyms')}:</span>
                      {m.synonyms.map(syn => (
                        <button
                          key={syn}
                          type="button"
                          onClick={() => void runLookup(syn, entry.lang)}
                          className="rounded-full border border-current/20 px-2 py-0.5 text-[11px] font-medium hover:bg-black/5"
                        >
                          {syn}
                        </button>
                      ))}
                    </div>
                  )}
                  {m.antonyms.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      <span className={`mr-1 text-[10px] font-bold uppercase ${subText}`}>{t('antonyms')}:</span>
                      {m.antonyms.map(ant => (
                        <button
                          key={ant}
                          type="button"
                          onClick={() => void runLookup(ant, entry.lang)}
                          className="rounded-full border border-current/15 px-2 py-0.5 text-[11px] opacity-80 hover:bg-black/5"
                        >
                          {ant}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {entry.relatedWords.length > 0 && (
                <div className="rounded-2xl border border-current/15 p-3.5">
                  <p className={`mb-1.5 text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                    {t('thesaurus')}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {entry.relatedWords.map(w => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => void runLookup(w, entry.lang)}
                        className="rounded-full bg-[#45695a]/12 px-2.5 py-1 text-[11px] font-semibold text-[#45695a] hover:bg-[#45695a]/20"
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {entry.geminiNote && (
                <div className="rounded-2xl border border-[#45695a]/30 bg-[#45695a]/10 p-3.5">
                  <p className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#45695a]">
                    <Sparkles size={11} /> {t('geminiNuance')}
                  </p>
                  <p className="whitespace-pre-wrap leading-relaxed">{entry.geminiNote}</p>
                </div>
              )}

              <div className="space-y-2 rounded-2xl border border-current/15 p-3">
                <p className={`text-[10px] font-bold uppercase tracking-wider ${subText}`}>
                  {t('practice')} ({APP_LANG_LABELS[entry.lang].name})
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={practiceSentence}
                    onChange={e => setPracticeSentence(e.target.value)}
                    placeholder={`Write a practice sentence with "${entry.word}"…`}
                    className={`min-w-0 flex-1 rounded-xl border px-3 py-1.5 text-xs outline-none ${inputCls}`}
                  />
                  <button
                    type="button"
                    disabled={!practiceSentence.trim()}
                    onClick={() => {
                      onSaveToNotes(
                        `Practice: ${entry.word}`,
                        `${formatLexicalNoteBody(entry)}\n\nPractice sentence:\n"${practiceSentence.trim()}"`
                      );
                      setPracticeSentence('');
                      setSavedNotice(`Saved practice sentence for "${entry.word}".`);
                    }}
                    className="shrink-0 rounded-xl bg-[#45695a] px-3 py-1.5 text-[11px] font-semibold text-white disabled:opacity-45"
                  >
                    {t('save')}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onSaveToNotes(`Word: ${entry.word}`, formatLexicalNoteBody(entry));
                    setSavedNotice(`Saved "${entry.word}" to Study Notes.`);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-3.5 py-2 text-xs font-semibold text-white"
                >
                  <Plus size={13} /> {t('saveToStudyNotes')}
                </button>
                {onInsertIntoCurrentNote && (
                  <button
                    type="button"
                    onClick={() => {
                      onInsertIntoCurrentNote(formatLexicalNoteBody(entry));
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-current/20 px-3.5 py-2 text-xs font-semibold"
                  >
                    {t('insertIntoNote')}
                  </button>
                )}
                {onCreateTask && (
                  <button
                    type="button"
                    onClick={() => {
                      const def = entry.meanings[0]?.definitions[0]?.definition || '';
                      onCreateTask(entry.word, def);
                      setSavedNotice(`Added study task for "${entry.word}".`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-current/20 px-3.5 py-2 text-xs font-semibold"
                  >
                    <CheckSquare size={13} /> {t('addStudyTask')}
                  </button>
                )}
                {canUseGemini && !entry.geminiNote && (
                  <button
                    type="button"
                    disabled={enrichBusy}
                    onClick={() => void handleEnrich()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#45695a]/40 px-3.5 py-2 text-xs font-semibold text-[#45695a] disabled:opacity-50"
                  >
                    <Sparkles size={13} /> {enrichBusy ? '…' : t('geminiNuance')}
                  </button>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
