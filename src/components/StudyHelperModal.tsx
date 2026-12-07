import { useEffect, useState, type FormEvent } from 'react';
import {
  Brain,
  Lock,
  Mic,
  Plus,
  RotateCcw,
  Settings2,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  Wifi,
  X,
} from 'lucide-react';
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
import { startListening, stopListening, stopSpeaking, subscribeVoiceState, type VoiceStatusSnapshot } from '../lib/voice-service';
import {
  WEDNESDAY_ACRONYM,
  WEDNESDAY_FULL_NAME,
  dispatchWednesdayAction,
  getDeviceCapabilitiesSummary,
  runWednesdayCommand,
  speakWednesdayReply,
} from '../lib/wednesday';
import {
  addMemoryEntry,
  deleteMemoryEntry,
  loadWednesdayMemory,
  loadWednesdayPrefs,
  resetLivingFaithDefaults,
  saveWednesdayPrefs,
  updateMemoryEntry,
  type MemoryCategory,
  type MemoryEntry,
  type WednesdayPrefs,
} from '../lib/wednesday-memory';

interface StudyHelperModalProps {
  store: PdaStore;
  books: Book[];
  initialTab?: 'companion' | 'memory' | 'controls';
  initialPrompt?: string;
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

const MEMORY_CAT_LABELS: Record<MemoryCategory, string> = {
  'living-faith': 'A Living Faith',
  'study-context': 'Study Context',
  'language-level': 'Language Level',
  preference: 'Preference',
  decision: 'Key Decision',
};

export default function StudyHelperModal({
  store,
  books,
  initialTab = 'companion',
  initialPrompt,
  onClose,
  onSaveAsNote,
}: StudyHelperModalProps) {
  const { isDark } = useTheme();
  const { lang, setLang, t } = useI18n();
  const [modalTab, setModalTab] = useState<'companion' | 'memory' | 'controls'>(initialTab);
  const [prefs, setPrefs] = useState<StudyHelperPrefs>(loadStudyPrefs);
  const [wPrefs, setWPrefs] = useState<WednesdayPrefs>(loadWednesdayPrefs);
  const [memories, setMemories] = useState<MemoryEntry[]>(loadWednesdayMemory);
  const [apiKey, setApiKey] = useState<string>(loadGeminiApiKey);
  const [question, setQuestion] = useState(initialPrompt || '');
  const [answer, setAnswer] = useState('');
  const [usedMode, setUsedMode] = useState<'local' | 'gemini' | ''>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [voiceSnap, setVoiceSnap] = useState<VoiceStatusSnapshot>({ state: 'idle', source: '', transcript: '', error: '' });

  // Memory form state
  const [memCat, setMemCat] = useState<MemoryCategory>('study-context');
  const [memTitle, setMemTitle] = useState('');
  const [memContent, setMemContent] = useState('');
  const [editingMemId, setEditingMemId] = useState<string | null>(null);

  useEffect(() => subscribeVoiceState(setVoiceSnap), []);

  function updatePrefs(next: StudyHelperPrefs) {
    setPrefs(next);
    saveStudyPrefs(next);
  }

  function updateWPrefs(next: WednesdayPrefs) {
    setWPrefs(next);
    saveWednesdayPrefs(next);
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
      if (kind === 'custom') {
        const res = await runWednesdayCommand(customText, { lang, books, store });
        setAnswer(res.text);
        setUsedMode(res.usedAi ? 'gemini' : 'local');
        if (res.action) dispatchWednesdayAction(res.action);
        speakWednesdayReply(res.spokenText, lang);
        return;
      }

      const canUseAi = !prefs.localOnly && Boolean(apiKey.trim());
      if (!canUseAi) {
        const localOut = runLocalStudyAssistant(kind, customText, store, books, prefs.scopes);
        setAnswer(localOut);
        setUsedMode('local');
        return;
      }

      const contextText = buildCrossAppContext(store, books, prefs.scopes);
      const taskPrompt =
        kind === 'today-plan'
          ? 'Create a focused, realistic study plan for today based on my due tasks, calendar, reading progress, and recent study sessions.'
          : kind === 'cross-summary'
            ? 'Give me a concise cross-app summary of my current reading, tasks, upcoming schedule, and key notes.'
            : 'Write 4 short self-test study questions (with brief answers) drawn from my recent notes, journal, and books.';

      const langName = APP_LANG_LABELS[lang].name;
      const fullPrompt = `You are W.E.D.N.E.S.D.A.Y., a warm, gentlemanly, caring study companion in Pocket PDA. Answer concisely in ${langName} using the shared Pocket PDA data below.\n\nSHARED POCKET PDA DATA:\n${contextText}\n\nREQUEST: ${taskPrompt}`;
      const result = await callStudyGemini(apiKey, fullPrompt);
      setAnswer(result);
      setUsedMode('gemini');
      speakWednesdayReply(result.slice(0, 500), lang);
    } catch (e) {
      setError((e as Error).message || 'Could not reach Gemini; switched to local view.');
      setAnswer(runLocalStudyAssistant(kind, customText, store, books, prefs.scopes));
      setUsedMode('local');
    } finally {
      setBusy(false);
    }
  }

  async function handleVoiceMic() {
    if (voiceSnap.state === 'listening') {
      stopListening();
      return;
    }
    setError('');
    const res = await startListening(lang);
    if (res.ok && res.transcript) {
      setQuestion(res.transcript);
      void runAction('custom', res.transcript);
    } else if (res.error) {
      setError(res.error);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;
    void runAction('custom', question);
  }

  function handleSaveMemory(e: FormEvent) {
    e.preventDefault();
    if (!memTitle.trim() || !memContent.trim()) return;
    if (editingMemId) {
      setMemories(updateMemoryEntry(editingMemId, { category: memCat, title: memTitle.trim(), content: memContent.trim() }));
      setEditingMemId(null);
    } else {
      setMemories(
        addMemoryEntry({
          category: memCat,
          title: memTitle,
          content: memContent,
          enabled: true,
          pinned: false,
          source: 'user',
        })
      );
    }
    setMemTitle('');
    setMemContent('');
  }

  const cardCls = isDark
    ? 'border-white/15 bg-[#1b2923] text-[#e6e4d8]'
    : 'border-[#dcd7c5] bg-[#fffdf7] text-[#263e37]';
  const inputCls = isDark
    ? 'border-white/15 bg-black/25 text-[#e6e4d8] placeholder:text-[#7e8f85]'
    : 'border-[#dfd9c7] bg-white text-[#263e37] placeholder:text-[#9aa49d]';
  const subText = isDark ? 'text-[#a4b2a9]' : 'text-[#71817a]';
  const isLocalActive = prefs.localOnly || !apiKey.trim();

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4" onClick={onClose}>
      <div
        onClick={e => e.stopPropagation()}
        className={`landscape-compact-modal flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border p-4 shadow-2xl sm:rounded-3xl sm:p-5 ${cardCls}`}
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Sparkles size={18} className="shrink-0 text-[#45695a]" />
            <div className="min-w-0">
              <h2 className="font-display truncate text-lg">W.E.D.N.E.S.D.A.Y. Companion</h2>
              <p className="flex items-center gap-1 truncate text-[10px] font-semibold uppercase tracking-wider opacity-70">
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
          <button type="button" aria-label="Close Wednesday" onClick={onClose} className="shrink-0 rounded-full p-1.5 hover:bg-black/5">
            <X size={17} />
          </button>
        </div>

        <div className="mb-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setModalTab('companion')}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
              modalTab === 'companion' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'
            }`}
          >
            <Sparkles size={12} /> Companion
          </button>
          <button
            type="button"
            onClick={() => setModalTab('memory')}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
              modalTab === 'memory' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'
            }`}
          >
            <Brain size={12} /> Memory Bank ({memories.filter(m => m.enabled).length})
          </button>
          <button
            type="button"
            onClick={() => setModalTab('controls')}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
              modalTab === 'controls' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'
            }`}
          >
            <Settings2 size={12} /> {t('controls')}
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto pr-0.5 text-xs">
          {modalTab === 'companion' && (
            <>
              <div className="rounded-2xl border border-[#45695a]/25 bg-[#45695a]/10 p-3">
                <p className="font-semibold text-[#45695a]">At your service! I am Wednesday.</p>
                <p className={`mt-0.5 text-[11px] leading-relaxed ${subText}`}>
                  Your steady companion grounded in care, clarity, Scripture, and <em>A Living Faith (v3.4)</em>. Device: {getDeviceCapabilitiesSummary()}.
                </p>
              </div>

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
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    const p = 'I need Scripture-anchored advice and calm encouragement for today.';
                    setQuestion(p);
                    void runAction('custom', p);
                  }}
                  className="rounded-full border border-current/20 px-3 py-1.5 text-xs font-semibold hover:bg-black/5 disabled:opacity-50"
                >
                  Scripture Advice
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    const p = 'Remind me of Entry #63 and A Living Faith.';
                    setQuestion(p);
                    void runAction('custom', p);
                  }}
                  className="rounded-full border border-current/20 px-3 py-1.5 text-xs font-semibold hover:bg-black/5 disabled:opacity-50"
                >
                  Living Faith #63
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleVoiceMic()}
                  aria-label={voiceSnap.state === 'listening' ? 'Stop listening' : 'Speak to Wednesday'}
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${
                    voiceSnap.state === 'listening'
                      ? 'border-[#b24b3a] bg-[#b24b3a] text-white'
                      : 'border-current/20 hover:bg-black/5'
                  }`}
                >
                  {voiceSnap.state === 'listening' ? <Square size={13} fill="currentColor" /> : <Mic size={15} />}
                </button>
                <input
                  type="text"
                  value={question}
                  onChange={e => setQuestion(e.target.value)}
                  placeholder="Command or ask Wednesday (e.g. 'Add task...', 'Need advice...')…"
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

              <div className="rounded-2xl border border-current/15 p-3.5 text-xs leading-relaxed">
                {busy ? (
                  <p className="py-6 text-center opacity-65">Thinking thoughtfully…</p>
                ) : answer ? (
                  <>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider opacity-60">
                        {usedMode === 'gemini' ? 'Wednesday via Gemini' : 'Wednesday On-Device'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {voiceSnap.state === 'speaking' ? (
                          <button
                            type="button"
                            onClick={stopSpeaking}
                            className="inline-flex items-center gap-1 rounded-full bg-[#b24b3a] px-2.5 py-0.5 text-[10px] font-semibold text-white"
                          >
                            <Square size={10} fill="currentColor" /> Stop Voice
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => speakWednesdayReply(answer, lang)}
                            className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-0.5 text-[10px] font-semibold"
                          >
                            <Volume2 size={11} /> Speak
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="whitespace-pre-wrap">{answer}</p>
                    <button
                      type="button"
                      onClick={() => {
                        onSaveAsNote(`Wednesday: ${(question || 'Study Companion').slice(0, 40)}`, answer);
                        onClose();
                      }}
                      className="mt-3 inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3.5 py-1.5 text-xs font-semibold text-white"
                    >
                      <Plus size={13} /> {t('saveToNotes')}
                    </button>
                  </>
                ) : (
                  <p className={`py-4 text-center ${subText}`}>
                    Tap the mic, choose a shortcut above, or type a command or question.
                  </p>
                )}
              </div>
            </>
          )}

          {modalTab === 'memory' && (
            <div className="space-y-3">
              <div className="grid gap-2 rounded-2xl border border-current/15 p-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => updateWPrefs({ ...wPrefs, allowReadMemory: !wPrefs.allowReadMemory })}
                  className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold ${
                    wPrefs.allowReadMemory ? 'border-[#45695a] bg-[#45695a]/10 text-[#45695a]' : 'border-current/20 opacity-70'
                  }`}
                >
                  Read Memory Bank: {wPrefs.allowReadMemory ? 'Allowed' : 'Paused'}
                </button>
                <button
                  type="button"
                  onClick={() => updateWPrefs({ ...wPrefs, allowWriteMemory: !wPrefs.allowWriteMemory })}
                  className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold ${
                    wPrefs.allowWriteMemory ? 'border-[#45695a] bg-[#45695a]/10 text-[#45695a]' : 'border-current/20 opacity-70'
                  }`}
                >
                  Write New Memories: {wPrefs.allowWriteMemory ? 'Allowed' : 'Paused'}
                </button>
              </div>

              <form onSubmit={handleSaveMemory} className="space-y-2 rounded-2xl border border-current/15 p-3">
                <div className="flex flex-wrap gap-2">
                  <select
                    value={memCat}
                    onChange={e => setMemCat(e.target.value as MemoryCategory)}
                    className={`rounded-xl border px-2.5 py-1.5 text-xs outline-none ${inputCls}`}
                  >
                    {(Object.keys(MEMORY_CAT_LABELS) as MemoryCategory[]).map(cat => (
                      <option key={cat} value={cat}>
                        {MEMORY_CAT_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={memTitle}
                    onChange={e => setMemTitle(e.target.value)}
                    placeholder="Memory title (e.g. Spanish level B1)…"
                    className={`min-w-0 flex-1 rounded-xl border px-3 py-1.5 text-xs outline-none ${inputCls}`}
                  />
                </div>
                <textarea
                  rows={2}
                  value={memContent}
                  onChange={e => setMemContent(e.target.value)}
                  placeholder="Details, study preference, key decision, or Living Faith note…"
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                />
                <div className="flex flex-wrap justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setMemories(resetLivingFaithDefaults())}
                    className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1 text-[11px] font-semibold"
                  >
                    <RotateCcw size={11} /> Restore Living Faith Defaults
                  </button>
                  <div className="flex gap-1.5">
                    {editingMemId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMemId(null);
                          setMemTitle('');
                          setMemContent('');
                        }}
                        className="rounded-full border border-current/20 px-3 py-1 text-[11px] font-semibold"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={!memTitle.trim() || !memContent.trim()}
                      className="rounded-full bg-[#45695a] px-4 py-1 text-[11px] font-semibold text-white disabled:opacity-50"
                    >
                      {editingMemId ? 'Update Memory' : 'Add to Memory Bank'}
                    </button>
                  </div>
                </div>
              </form>

              <div className="space-y-2">
                {memories.map(m => (
                  <div key={m.id} className={`rounded-2xl border p-3 ${m.enabled ? 'border-current/15' : 'border-current/10 opacity-55'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[9px] font-bold uppercase text-[#45695a]">
                          {MEMORY_CAT_LABELS[m.category]}
                        </span>
                        <p className="mt-1 font-semibold">{m.title}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setMemories(updateMemoryEntry(m.id, { enabled: !m.enabled }))}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            m.enabled ? 'bg-[#45695a] text-white' : 'border border-current/20'
                          }`}
                        >
                          {m.enabled ? 'On' : 'Off'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMemId(m.id);
                            setMemCat(m.category);
                            setMemTitle(m.title);
                            setMemContent(m.content);
                          }}
                          className="rounded-full border border-current/20 px-2 py-0.5 text-[10px] font-semibold"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          aria-label="Delete memory"
                          onClick={() => setMemories(deleteMemoryEntry(m.id))}
                          className="rounded-full p-1 text-[#b24b3a]"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                    <p className={`mt-1 leading-relaxed ${subText}`}>{m.content}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {modalTab === 'controls' && (
            <div className="space-y-3">
              <div className="space-y-3 rounded-2xl border border-current/15 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">{t('localOnlyMode')}</p>
                    <p className={`text-[11px] ${subText}`}>Disable all network AI calls and run strictly on-device</p>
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

                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">Wednesday Voice Output</p>
                    <p className={`text-[11px] ${subText}`}>Speak replies aloud via unified voice service</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateWPrefs({ ...wPrefs, voiceOutputEnabled: !wPrefs.voiceOutputEnabled })}
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                      wPrefs.voiceOutputEnabled ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'
                    }`}
                  >
                    {wPrefs.voiceOutputEnabled ? 'Voice On' : 'Muted'}
                  </button>
                </div>

                <div>
                  <p className="mb-1.5 font-semibold opacity-80">App &amp; Companion Language</p>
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
                  <p className="mb-1.5 font-semibold opacity-80">Context shared with Wednesday:</p>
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

              <div className="rounded-2xl border border-current/15 p-3">
                <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#45695a]">
                  W.E.D.N.E.S.D.A.Y. &amp; Zeroth/Three Laws Ethic
                </p>
                <p className={`mb-2 text-[11px] font-medium ${subText}`}>{WEDNESDAY_FULL_NAME}</p>
                <div className="grid gap-1.5 sm:grid-cols-3">
                  {WEDNESDAY_ACRONYM.map((item, i) => (
                    <div key={`${item.letter}-${i}`} className="rounded-xl border border-current/10 px-2.5 py-1.5">
                      <span className="font-bold text-[#45695a]">{item.letter}</span> · <span className="font-semibold">{item.word}</span>
                      <p className={`text-[10px] ${subText}`}>{item.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
