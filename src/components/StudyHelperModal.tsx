import { useState, type FormEvent } from 'react';
import { Lock, Plus, Settings2, Sparkles, Wifi, X } from 'lucide-react';
import type { Book } from '../lib/library-db';
import { APP_LANG_LABELS, useI18n, type AppLang } from '../lib/i18n';
import {
  loadGeminiApiKey,
  loadStudyPrefs,
  saveGeminiApiKey,
  saveStudyPrefs,
  type PdaStore,
  type StudyContextScopes,
  type StudyHelperPrefs,
} from '../lib/pda-db';
import {
  buildCrossAppContext,
  callStudyGemini,
  runLocalStudyAssistant,
  type StudyActionKind,
} from '../lib/study-helper';
import { useTheme } from '../lib/theme';

interface StudyHelperModalProps {
  store: PdaStore;
  books: Book[];
  onClose: () => void;
  onSaveAsNote: (title: string, body: string) => void;
}

const SCOPE_LABELS: Array<{ key: keyof StudyContextScopes; label: string }> = [
  { key: 'books', label: 'Books & Progress' },
  { key: 'sessions', label: 'Study Sessions' },
  { key: 'tasks', label: 'Tasks' },
  { key: 'events', label: 'Calendar' },
  { key: 'notes', label: 'Notes & Journal' },
  { key: 'reminders', label: 'Reminders' },
  { key: 'contacts', label: 'Contacts' },
];

export default function StudyHelperModal({
  store,
  books,
  onClose,
  onSaveAsNote,
}: StudyHelperModalProps) {
  const { isDark } = useTheme();
  const { lang, setLang, t } = useI18n();
  const [prefs, setPrefs] = useState<StudyHelperPrefs>(loadStudyPrefs);
  const [apiKey, setApiKey] = useState<string>(loadGeminiApiKey);
  const [showSettings, setShowSettings] = useState(() => !loadGeminiApiKey() && !loadStudyPrefs().localOnly);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [usedMode, setUsedMode] = useState<'local' | 'gemini' | ''>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function updatePrefs(next: StudyHelperPrefs) {
    setPrefs(next);
    saveStudyPrefs(next);
  }

  function toggleScope(key: keyof StudyContextScopes) {
    updatePrefs({
      ...prefs,
      scopes: { ...prefs.scopes, [key]: !prefs.scopes[key] },
    });
  }

  function handleKeyChange(val: string) {
    setApiKey(val);
    saveGeminiApiKey(val);
  }

  async function runAction(kind: StudyActionKind, customText = question) {
    setError('');
    setBusy(true);
    try {
      const canUseAi = !prefs.localOnly && Boolean(apiKey.trim());
      if (!canUseAi) {
        setAnswer(runLocalStudyAssistant(kind, customText, store, books, prefs.scopes));
        setUsedMode('local');
        return;
      }

      const contextText = buildCrossAppContext(store, books, prefs.scopes);
      const taskPrompt =
        kind === 'today-plan'
          ? 'Create a focused, realistic study plan for today based on my due tasks, calendar, reading progress, and recent study sessions.'
          : kind === 'cross-summary'
            ? 'Give me a concise cross-app summary of my current reading, tasks, upcoming schedule, and key notes.'
            : kind === 'quiz'
              ? 'Write 4 short self-test study questions (with brief answers) drawn from my recent notes, journal, and books.'
              : customText.trim() || 'Help me review what I am currently studying.';

      const langName = APP_LANG_LABELS[lang].name;
      const fullPrompt = `You are the Pocket PDA Study Helper. Answer concisely in ${langName} using ONLY the user's shared Pocket PDA data below.\n\nSHARED POCKET PDA DATA:\n${contextText}\n\nREQUEST: ${taskPrompt}`;
      const result = await callStudyGemini(apiKey, fullPrompt);
      setAnswer(result);
      setUsedMode('gemini');
    } catch (e) {
      setError((e as Error).message || 'Could not reach Gemini; switched to local view.');
      setAnswer(runLocalStudyAssistant(kind, customText, store, books, prefs.scopes));
      setUsedMode('local');
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;
    void runAction('custom', question);
  }

  const cardCls = isDark
    ? 'border-white/15 bg-[#1b2923] text-[#e6e4d8]'
    : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]';
  const inputCls = isDark
    ? 'border-white/15 bg-black/25 text-[#e6e4d8] placeholder:text-[#7e8f85]'
    : 'border-[#dfd9c7] bg-white text-[#263e37] placeholder:text-[#9aa49d]';

  const isLocalActive = prefs.localOnly || !apiKey.trim();

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={onClose}>
      <div
        onClick={e => e.stopPropagation()}
        className={`flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border p-4 shadow-2xl sm:rounded-3xl sm:p-5 ${cardCls}`}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Sparkles size={17} className="shrink-0 text-[#45695a]" />
            <div className="min-w-0">
              <h2 className="font-display truncate text-lg">{t('studyHelper')}</h2>
              <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider opacity-70">
                {isLocalActive ? (
                  <>
                    <Lock size={10} /> {t('localOnlyActive')}
                  </>
                ) : (
                  <>
                    <Wifi size={10} /> {t('geminiSharedContext')}
                  </>
                )}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowSettings(s => !s)}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                showSettings ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-current/20'
              }`}
            >
              <Settings2 size={12} /> {t('controls')}
            </button>
            <button type="button" aria-label="Close Study Helper" onClick={onClose} className="rounded-full p-1.5 hover:bg-black/5">
              <X size={17} />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto pr-0.5">
          {showSettings && (
            <div className="space-y-3 rounded-2xl border border-current/15 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold">{t('localOnlyMode')}</p>
                  <p className="text-[11px] opacity-70">Disable all network AI calls and run strictly on-device</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={prefs.localOnly}
                  onClick={() => updatePrefs({ ...prefs, localOnly: !prefs.localOnly })}
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                    prefs.localOnly ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'
                  }`}
                >
                  {prefs.localOnly ? 'Local Only' : 'Allow AI'}
                </button>
              </div>

              <div>
                <p className="mb-1.5 font-semibold opacity-80">App &amp; Helper Language</p>
                <div className="flex flex-wrap gap-1.5">
                  {(['en', 'es', 'fr'] as AppLang[]).map(code => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setLang(code)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        lang === code ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-75'
                      }`}
                    >
                      {APP_LANG_LABELS[code].name}
                    </button>
                  ))}
                </div>
              </div>

              {!prefs.localOnly && (
                <div>
                  <label className="mb-1 block font-semibold opacity-80">
                    Gemini API Key (from aistudio.google.com, stored on-device)
                  </label>
                  <input
                    type="password"
                    value={apiKey}
                    onChange={e => handleKeyChange(e.target.value)}
                    placeholder="Paste Gemini API key…"
                    className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                  />
                </div>
              )}

              <div>
                <p className="mb-1.5 font-semibold opacity-80">Context shared with Study Helper:</p>
                <div className="flex flex-wrap gap-1.5">
                  {SCOPE_LABELS.map(item => {
                    const active = prefs.scopes[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => toggleScope(item.key)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                          active ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-65'
                        }`}
                      >
                        {active ? '✓ ' : ''}
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void runAction('today-plan')}
              className="rounded-full border border-current/20 px-3 py-1.5 text-xs font-semibold hover:bg-black/5 disabled:opacity-50"
            >
              {t('todaysStudyPlan')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void runAction('cross-summary')}
              className="rounded-full border border-current/20 px-3 py-1.5 text-xs font-semibold hover:bg-black/5 disabled:opacity-50"
            >
              {t('crossAppSummary')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void runAction('quiz')}
              className="rounded-full border border-current/20 px-3 py-1.5 text-xs font-semibold hover:bg-black/5 disabled:opacity-50"
            >
              {t('quizMe')}
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex gap-2">
            <input
              type="text"
              value={question}
              onChange={e => setQuestion(e.target.value)}
              placeholder={isLocalActive ? 'Search or ask across your local PDA data…' : 'Ask anything across your books, tasks & notes…'}
              className={`min-w-0 flex-1 rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
            />
            <button
              type="submit"
              disabled={busy || !question.trim()}
              className="shrink-0 rounded-xl bg-[#45695a] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {t('ask')}
            </button>
          </form>

          {error && <p className="rounded-xl bg-[#fbede7] px-3 py-2 text-xs text-[#874c3e]">{error}</p>}

          <div className="rounded-2xl border border-current/15 p-3 text-xs leading-relaxed">
            {busy ? (
              <p className="py-6 text-center opacity-65">Preparing study response…</p>
            ) : answer ? (
              <>
                {usedMode && (
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider opacity-60">
                    {usedMode === 'gemini' ? 'Generated via Gemini' : 'Generated On-Device (Local)'}
                  </p>
                )}
                <p className="whitespace-pre-wrap">{answer}</p>
                <button
                  type="button"
                  onClick={() => {
                    onSaveAsNote('Study Helper Note', answer);
                    onClose();
                  }}
                  className="mt-3 inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3.5 py-1.5 text-xs font-semibold text-white"
                >
                  <Plus size={13} /> {t('saveToNotes')}
                </button>
              </>
            ) : (
              <p className="py-6 text-center opacity-60">
                Choose a quick action above or ask a question across your enabled Pocket PDA sections.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
