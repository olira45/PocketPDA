import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Brain,
  CheckCircle2,
  FilePlus2,
  Gamepad2,
  Lock,
  Mic,
  Plus,
  RotateCcw,
  Settings2,
  Compass,
  Sparkles,
  Square,
  Trash2,
  Undo2,
  Volume2,
  Wifi,
} from 'lucide-react';
import { SpatialRoomShell } from './SpatialRoomShell';
import { loadFavoriteTeams, resetFavoriteTeams, saveFavoriteTeams } from '../lib/favorite-teams';
import type { Book } from '../lib/library-db';
import { loadFlashcards, saveFlashcards } from '../lib/academic-db';
import { APP_LANG_LABELS, useI18n, type AppLang } from '../lib/i18n';
import {
  getEducationStageMeta,
  loadEducationStage,
  loadGeminiApiKey,
  loadStudyPrefs,
  saveGeminiApiKey,
  saveStudyPrefs,
  type EducationStage,
  type PdaStore,
  type StudyContextScopes,
  type StudyHelperPrefs,
} from '../lib/pda-db';
import { WednesdayVocationalSpine } from './WednesdayVocationalSpine';
import WednesdayRichText, { stripMarkdownSyntax } from './WednesdayRichText';
import {
  buildCrossAppContext,
  callStudyGemini,
  getFormationPromptBlock,
  getGeminiRuntimeStatus,
  getWednesdayBrainState,
  resetGeminiRuntimeStatus,
  runLocalStudyAssistant,
  subscribeGeminiRuntimeStatus,
  verifyGeminiConnection,
  type StudyActionKind,
} from '../lib/study-helper';
import { useTheme } from '../lib/theme';
import { startListening, stopAllVoice, stopListening, stopSpeaking, subscribeVoiceState, type VoiceStatusSnapshot } from '../lib/voice-service';
import {
  WEDNESDAY_ACRONYM,
  WEDNESDAY_FULL_NAME,
  WEDNESDAY_IDENTITY_LINE,
  appendDeskTurn,
  clearDeskThread,
  dispatchWednesdayAction,
  executeWednesdayUndo,
  formatFullThreadForNote,
  getActiveDeskSnapshot,
  getDeskThreadState,
  getDeviceCapabilitiesSummary,
  markDeskTurnUndone,
  runWednesdayCommand,
  speakWednesdayReply,
  subscribeActiveDesk,
  subscribeDeskThread,
  type ActiveDeskSnapshot,
  type DeskThreadState,
  type WednesdayActionType,
} from '../lib/wednesday';
import {
  MEMORY_TEMPLATES,
  addMemoryEntry,
  applyMemoryTemplate,
  deleteMemoryEntry,
  describeActiveMemoryFocus,
  loadQuietFocusMode,
  loadWednesdayMemory,
  loadWednesdayPrefs,
  resetLivingFaithDefaults,
  saveQuietFocusMode,
  saveWednesdayPrefs,
  updateMemoryEntry,
  type MemoryCategory,
  type MemoryEntry,
  type MemoryTemplateId,
  type WednesdayPrefs,
} from '../lib/wednesday-memory';
import {
  materializeSelectedFlashcards,
  type OfflineFlashcardCandidate,
} from '../lib/wednesday-offline-nlp';

import WednesdayParlor, { type ParlorGameId } from './WednesdayParlor';
import { WednesdayCommandDeck } from './WednesdayCommandDeck';

interface StudyHelperModalProps {
  educationStage?: EducationStage;
  store: PdaStore;
  books: Book[];
  initialTab?: 'companion' | 'memory' | 'controls' | 'games';
  initialPrompt?: string;
  activeGame?: ParlorGameId;
  onSelectGame?: (game: ParlorGameId) => void;
  gameClosetOpen?: boolean;
  onToggleGameCloset?: (open: boolean) => void;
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
  activeGame,
  onSelectGame,
  gameClosetOpen,
  onToggleGameCloset,
  onClose,
  educationStage: propEducationStage,
  onSaveAsNote,
}: StudyHelperModalProps) {
  const { isDark } = useTheme();
  const { lang, setLang, t } = useI18n();
  const [modalTab, setModalTab] = useState<'companion' | 'memory' | 'vocation' | 'controls' | 'games'>(initialTab);
  const [prefs, setPrefs] = useState<StudyHelperPrefs>(loadStudyPrefs);
  const [educationStage, setEducationStage] = useState<EducationStage>(() => propEducationStage ?? loadEducationStage());
  const [wPrefs, setWPrefs] = useState<WednesdayPrefs>(loadWednesdayPrefs);
  const [favTeams, setFavTeams] = useState<string[]>(loadFavoriteTeams);
  const [newTeamInput, setNewTeamInput] = useState('');
  const [memories, setMemories] = useState<MemoryEntry[]>(loadWednesdayMemory);
  const [apiKey, setApiKey] = useState<string>(loadGeminiApiKey);
  const [question, setQuestion] = useState(initialPrompt || '');
  const [thread, setThread] = useState<DeskThreadState>(getDeskThreadState);
  const [deskSnap, setDeskSnap] = useState<ActiveDeskSnapshot>(getActiveDeskSnapshot);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [testingConn, setTestingConn] = useState(false);
  const [connResult, setConnResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [voiceSnap, setVoiceSnap] = useState<VoiceStatusSnapshot>({ state: 'idle', source: '', transcript: '', error: '' });
  const threadEndRef = useRef<HTMLDivElement>(null);

  // Memory form state
  const [memCat, setMemCat] = useState<MemoryCategory>('study-context');
  const [memTitle, setMemTitle] = useState('');
  const [memContent, setMemContent] = useState('');
  const [editingMemId, setEditingMemId] = useState<string | null>(null);
  const [quietFocus, setQuietFocus] = useState<boolean>(loadQuietFocusMode);
  const [cardChecks, setCardChecks] = useState<Record<string, Record<string, boolean>>>({});
  const [savedCardMsgIds, setSavedCardMsgIds] = useState<Record<string, boolean>>({});
  const [geminiRuntime, setGeminiRuntime] = useState(getGeminiRuntimeStatus);

  useEffect(() => { if (propEducationStage) setEducationStage(propEducationStage); }, [propEducationStage]);
  useEffect(() => {
    const fn = (e: Event) => { const v = (e as CustomEvent<EducationStage>).detail; if (v) setEducationStage(v); };
    window.addEventListener('pocket-education-stage-changed', fn);
    return () => window.removeEventListener('pocket-education-stage-changed', fn);
  }, []);
  useEffect(() => subscribeVoiceState(setVoiceSnap), []);
  useEffect(() => subscribeGeminiRuntimeStatus(setGeminiRuntime), []);
  useEffect(() => () => { stopAllVoice(); }, []);
  useEffect(() => subscribeDeskThread(setThread), []);
  useEffect(() => subscribeActiveDesk(setDeskSnap), []);

  // Draft recovery for Wednesday prompt & Memory editor when WebView / iOS backgrounds
  useEffect(() => {
    try {
      const savedQ = localStorage.getItem('pocket-pda-draft-wednesday-q');
      if (!initialPrompt && savedQ) setQuestion(savedQ);
    } catch {}
    const flush = () => {
      try {
        if (question.trim()) localStorage.setItem('pocket-pda-draft-wednesday-q', question);
        else localStorage.removeItem('pocket-pda-draft-wednesday-q');
        if (memTitle.trim() || memContent.trim()) {
          localStorage.setItem(
            'pocket-pda-draft-memory',
            JSON.stringify({ cat: memCat, title: memTitle, content: memContent })
          );
        }
      } catch {}
    };
    window.addEventListener('pocket-flush-drafts', flush);
    return () => {
      flush();
      window.removeEventListener('pocket-flush-drafts', flush);
    };
  }, [initialPrompt, question, memCat, memTitle, memContent]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [thread.messages.length, busy]);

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
    resetGeminiRuntimeStatus();
    setConnResult(null);
  }

  async function handleTestConnection() {
    setTestingConn(true);
    setConnResult(null);
    try {
      const res = await verifyGeminiConnection(apiKey);
      setConnResult(res);
    } finally {
      setTestingConn(false);
    }
  }

  function isCandidateChecked(msgId: string, cand: OfflineFlashcardCandidate): boolean {
    const map = cardChecks[msgId];
    if (map && typeof map[cand.id] === 'boolean') return map[cand.id];
    return cand.selected;
  }

  function toggleCandidateCheck(msgId: string, cand: OfflineFlashcardCandidate) {
    const curr = isCandidateChecked(msgId, cand);
    setCardChecks(prev => ({
      ...prev,
      [msgId]: { ...(prev[msgId] || {}), [cand.id]: !curr },
    }));
  }

  function saveMessageFlashcardCandidates(msgId: string, candidates: OfflineFlashcardCandidate[]) {
    const picked = candidates.map(c => ({ ...c, selected: isCandidateChecked(msgId, c) }));
    const created = materializeSelectedFlashcards(picked);
    if (created.length === 0) {
      setNotice('Select at least one flashcard checkbox before saving.');
      return;
    }
    saveFlashcards([...created, ...loadFlashcards()]);
    dispatchWednesdayAction({ type: 'store-updated' });
    setSavedCardMsgIds(prev => ({ ...prev, [msgId]: true }));
    setNotice(`Saved ${created.length} SM-2 flashcard${created.length === 1 ? '' : 's'} into Academic Studio.`);
  }

  async function runAction(kind: StudyActionKind, customText = question) {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (kind === 'custom') {
        const promptText = customText.trim();
        if (!promptText) return;
        const res = await runWednesdayCommand(promptText, {
          lang,
          books,
          store,
          deskSnapshot: deskSnap,
          recentTurns: thread.messages,
          lastActiveTopic: thread.lastActiveTopic,
          lastReferencedSource: thread.lastReferencedSource,
          testMyGraspPending: thread.testMyGraspPending,
          educationStage,
        });
        appendDeskTurn(promptText, {
          text: res.text,
          usedAi: res.usedAi,
          modeLabel: res.modeLabel || (res.usedAi ? 'Hybrid Brain · Live Gemini' : 'On-Device · Local Brain'),
          gear: res.gear,
          turnMeta: res.turnMeta,
          topic: res.topic,
          referencedSource: res.referencedSource,
          undo: res.undo,
          testMyGraspPending: res.testMyGraspPending,
          restReminderShown: res.restReminderShown,
          actionChips: res.actionChips,
          flashcardCandidates: res.flashcardCandidates,
        });
        setQuestion('');
        try { localStorage.removeItem('pocket-pda-draft-wednesday-q'); } catch {}
        if (res.action) dispatchWednesdayAction(res.action);
        speakWednesdayReply(res.spokenText, lang);
        return;
      }

      const labelForTurn =
        kind === 'today-plan'
          ? t('todaysStudyPlan')
          : kind === 'cross-summary'
            ? t('crossAppSummary')
            : t('quizMe');

      const canUseAi = !prefs.localOnly && Boolean(apiKey.trim());
      if (!canUseAi) {
        const localOut = runLocalStudyAssistant(kind, customText, store, books, prefs.scopes, educationStage);
        appendDeskTurn(labelForTurn, {
          text: localOut,
          usedAi: false,
          modeLabel: 'Wednesday On-Device',
          topic: labelForTurn,
        });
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
      const formationSpec = getFormationPromptBlock(taskPrompt, langName, store, books, educationStage);
      const recentBlock = thread.messages
        .slice(-6)
        .map(m => `${m.role === 'user' ? 'USER' : 'W.E.D.N.E.S.D.A.Y.'}: ${m.text}`)
        .join('\n');
      const fullPrompt = `You are W.E.D.N.E.S.D.A.Y. (${WEDNESDAY_FULL_NAME}), a calm, observant gentlemanly study partner in Pocket PDA.\n${formationSpec}${recentBlock ? `\n\nRECENT CONVERSATION:\n${recentBlock}` : ''}\n\nSHARED POCKET PDA DATA:\n${contextText}\n\nREQUEST: ${taskPrompt}`;
      const result = await callStudyGemini(apiKey, fullPrompt);
      appendDeskTurn(labelForTurn, {
        text: result,
        usedAi: true,
        modeLabel: 'Hybrid Brain · Live Gemini',
        topic: labelForTurn,
      });
      speakWednesdayReply(result, lang);
    } catch (e) {
      const msg = (e as Error).message || 'Could not reach Gemini; switched to local view.';
      setError(msg);
      const fallback = runLocalStudyAssistant(kind, customText, store, books, prefs.scopes, educationStage);
      appendDeskTurn(kind, {
        text: fallback,
        usedAi: false,
        modeLabel: 'Wednesday On-Device',
      });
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
  const handleClose = () => {
    stopAllVoice();
    onClose();
  };
  const brain = getWednesdayBrainState(prefs.localOnly, apiKey, geminiRuntime);
  const stageMeta = getEducationStageMeta(educationStage);

  return (
    <SpatialRoomShell
      breadcrumbs={['Home', 'W.E.D.N.E.S.D.A.Y.']}
      title="W.E.D.N.E.S.D.A.Y. Companion"
      onBack={handleClose}
      contentClassName="mx-auto flex w-full max-w-4xl flex-col gap-3 px-3.5 py-4 sm:px-6 sm:py-5"
    >
      <div
        data-testid="wednesday-brain-banner"
        className={`flex flex-col gap-1 rounded-xl border border-current/12 px-3 py-2 text-[10px] font-bold uppercase leading-snug tracking-wider ${
          brain.mode === 'hybrid-gemini' ? 'text-[#45695a]' : 'opacity-85'
        }`}
      >
        <div className="flex items-start gap-1.5">
          <span className="mt-0.5 shrink-0">{brain.mode === 'hybrid-gemini' ? <Wifi size={11} /> : <Lock size={11} />}</span>
          <span>{brain.label} · LEVEL: {stageMeta.shortLabel}</span>
        </div>
        {brain.lastError && (
          <p className="text-[11px] font-semibold normal-case tracking-normal text-[#b24b3a] dark:text-[#f2a699]">
            Gemini diagnostic: {brain.lastError}
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setModalTab('companion')}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
              modalTab === 'companion' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'
            }`}
          >
            <Sparkles size={12} /> Companion ({Math.ceil(thread.messages.length / 2)}/20)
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
          <button
            type="button"
            onClick={() => setModalTab('vocation')}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
              modalTab === 'vocation' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'
            }`}
          >
            <Compass size={12} /> Vocation
          </button>
          <button
            type="button"
            onClick={() => setModalTab('games')}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
              modalTab === 'games' ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'
            }`}
          >
            <Gamepad2 size={12} /> Games (6)
          </button>
        </div>

        <div className="space-y-3 text-xs">
          {modalTab === 'companion' && (
            <>
              <WednesdayCommandDeck onSaveNote={onSaveAsNote} onDeployVeronica={(p) => void runAction('custom', p)} />
              <div className="rounded-2xl border border-[#45695a]/25 bg-[#45695a]/10 p-3">
                <p className="font-semibold text-[#45695a]">At your service! I am Wednesday.</p>
                <p className="mt-0.5 text-[11px] font-medium leading-relaxed">{WEDNESDAY_IDENTITY_LINE}</p>
                <p className={`mt-1 text-[10px] leading-relaxed ${subText}`}>
                  Study level: {stageMeta.label} ({stageMeta.description}). Guided by {describeActiveMemoryFocus(memories)}. Device: {getDeviceCapabilitiesSummary()}.
                  {deskSnap.readerBook
                    ? ` · Active Reader: ${deskSnap.readerBook.title} (p. ${deskSnap.readerBook.currentPage})`
                    : deskSnap.activeNote
                      ? ` · Active Note: ${deskSnap.activeNote.title}`
                      : ''}
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction('custom', 'Brief me for today')}
                  className="rounded-full border border-[#45695a]/35 bg-[#45695a]/10 px-3 py-1 text-[11px] font-semibold text-[#36594d] hover:bg-[#45695a]/15 disabled:opacity-50 dark:text-[#b7d6c6]"
                >
                  Brief me for today
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction('custom', 'Summarize this page')}
                  className="rounded-full border border-current/20 px-3 py-1 text-[11px] font-semibold hover:bg-black/5 disabled:opacity-50"
                >
                  Summarize this page
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction('custom', 'Explain simply using an everyday analogy')}
                  className="rounded-full border border-[#45695a]/40 bg-[#45695a]/10 px-3 py-1 text-[11px] font-semibold text-[#36594d] hover:bg-[#45695a]/15 disabled:opacity-50 dark:text-[#b7d6c6]"
                >
                  Explain Simply (Everyday Analogy)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction('custom', 'Make flashcards from this page')}
                  className="rounded-full border border-current/20 px-3 py-1 text-[11px] font-semibold hover:bg-black/5 disabled:opacity-50"
                >
                  Make flashcards
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction('custom', 'Define tough words here')}
                  className="rounded-full border border-current/20 px-3 py-1 text-[11px] font-semibold hover:bg-black/5 disabled:opacity-50"
                >
                  Define tough words
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction('custom', 'Teach It Back')}
                  className="rounded-full border border-[#45695a]/40 bg-[#45695a]/10 px-3 py-1 text-[11px] font-semibold text-[#36594d] hover:bg-[#45695a]/15 disabled:opacity-50 dark:text-[#b7d6c6]"
                >
                  {t('teachItBackBtn')}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction('custom', 'Test My Grasp')}
                  className="rounded-full border border-[#a66854]/40 bg-[#a66854]/10 px-3 py-1 text-[11px] font-semibold text-[#8c4b37] hover:bg-[#a66854]/15 disabled:opacity-50 dark:text-[#e3b2a3]"
                >
                  {t('testMyGraspBtn')}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction('today-plan')}
                  className="rounded-full border border-current/20 px-3 py-1 text-[11px] font-semibold hover:bg-black/5 disabled:opacity-50"
                >
                  {t('todaysStudyPlan')}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction('quiz')}
                  className="rounded-full border border-current/20 px-3 py-1 text-[11px] font-semibold hover:bg-black/5 disabled:opacity-50"
                >
                  {t('quizMe')}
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
                  placeholder={
                    thread.testMyGraspPending
                      ? t('explainPlainPh')
                      : t('askWedPh')
                  }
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
              {notice && (
                <p className="flex items-center gap-1.5 rounded-xl bg-[#45695a]/15 px-3 py-2 text-xs font-semibold text-[#45695a]">
                  <CheckCircle2 size={14} /> {notice}
                </p>
              )}

              <div className="rounded-2xl border border-current/15 p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-current/10 pb-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-65">
                    Desk Thread ({Math.ceil(thread.messages.length / 2)} / 20 turns)
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {voiceSnap.state === 'speaking' && (
                      <button
                        type="button"
                        onClick={stopSpeaking}
                        className="inline-flex items-center gap-1 rounded-full bg-[#b24b3a] px-2.5 py-0.5 text-[10px] font-semibold text-white"
                      >
                        <Square size={10} fill="currentColor" /> Stop Voice
                      </button>
                    )}
                    {thread.messages.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onSaveAsNote(
                              `Wednesday Desk Thread (${new Date().toLocaleDateString()})`,
                              formatFullThreadForNote(thread.messages)
                            );
                            setNotice('Posted full uncut Desk Thread to Notes & Journal.');
                          }}
                          className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-2.5 py-0.5 text-[10px] font-semibold text-white"
                        >
                          <FilePlus2 size={10} /> Post Full Thread to Notes
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            clearDeskThread();
                            setNotice('');
                          }}
                          className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-0.5 text-[10px] font-semibold opacity-80 hover:opacity-100"
                        >
                          Clear Desk
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {thread.messages.length === 0 && !busy ? (
                  <p className={`py-5 text-center ${subText}`}>
                    Tap the mic, pick a quick action above, or ask Wednesday anything on your desk.
                  </p>
                ) : (
                  <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                    {thread.messages.map((msg, idx) => (
                      <div
                        key={msg.id}
                        className={`rounded-xl border p-2.5 text-xs leading-relaxed ${
                          msg.role === 'user'
                            ? 'ml-6 border-[#45695a]/25 bg-[#45695a]/10'
                            : 'mr-2 border-current/12 bg-black/[0.02] dark:bg-white/[0.03]'
                        }`}
                      >
                        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[10px] font-bold uppercase tracking-wider opacity-60">
                            {msg.role === 'user' ? 'You' : msg.modeLabel || 'Wednesday'}
                          </span>
                          {msg.role === 'wednesday' && (
                            <div className="flex flex-wrap items-center gap-1">
                              {msg.undo && (
                                <button
                                  type="button"
                                  disabled={msg.undone}
                                  onClick={() => {
                                    if (msg.undo && executeWednesdayUndo(msg.undo)) {
                                      markDeskTurnUndone(msg.id);
                                      setNotice(`Undone: ${msg.undo.label}`);
                                    }
                                  }}
                                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    msg.undone
                                      ? 'border border-current/15 opacity-55'
                                      : 'bg-[#a66854] text-white hover:opacity-90'
                                  }`}
                                >
                                  <Undo2 size={10} /> {msg.undone ? 'Undone ✓' : 'Undo'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => speakWednesdayReply(msg.text, lang)}
                                className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2 py-0.5 text-[10px] font-semibold"
                              >
                                <Volume2 size={10} /> Speak
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const prevUser = idx > 0 ? thread.messages[idx - 1]?.text : '';
                                  const noteTitle = `Wednesday: ${(prevUser || 'Study Reply').slice(0, 46)}`;
                                  onSaveAsNote(noteTitle, stripMarkdownSyntax(msg.text));
                                  setNotice('Posted complete reply to Notes & Journal.');
                                }}
                                className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-2 py-0.5 text-[10px] font-semibold text-white"
                              >
                                <Plus size={10} /> Post Reply to Notes
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="whitespace-pre-wrap">
                          {msg.role === 'wednesday' ? (
                            <WednesdayRichText text={msg.text} books={books} onNavigate={handleClose} />
                          ) : (
                            msg.text
                          )}
                        </div>

                        {msg.role === 'wednesday' && msg.actionChips && msg.actionChips.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5 border-t border-current/10 pt-2">
                            {msg.actionChips.map((chip, ci) => (
                              <button
                                key={`${msg.id}-chip-${ci}`}
                                type="button"
                                onClick={() => {
                                  if (chip.actionType) {
                                    dispatchWednesdayAction(chip.actionType as WednesdayActionType);
                                    setNotice(`Applied: ${chip.label}`);
                                  } else if (chip.prompt) {
                                    void runAction('custom', chip.prompt);
                                  }
                                }}
                                className="inline-flex items-center gap-1 rounded-full border border-[#45695a]/40 bg-[#45695a]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#36594d] hover:bg-[#45695a]/20 dark:text-[#b7d6c6]"
                              >
                                {chip.label}
                              </button>
                            ))}
                          </div>
                        )}

                        {msg.role === 'wednesday' && msg.flashcardCandidates && msg.flashcardCandidates.length > 0 && (
                          <div className="mt-2.5 space-y-1.5 rounded-xl border border-[#45695a]/25 bg-white/60 p-2.5 dark:bg-black/20">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#45695a]">
                              Flashcard Preview Checklist ({msg.flashcardCandidates.filter(c => isCandidateChecked(msg.id, c)).length} selected)
                            </p>
                            {msg.flashcardCandidates.map(cand => {
                              const checked = isCandidateChecked(msg.id, cand);
                              return (
                                <label key={cand.id} className="flex cursor-pointer items-start gap-2 rounded-lg border border-current/10 p-1.5 text-[11px]">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleCandidateCheck(msg.id, cand)}
                                    className="mt-0.5 accent-[#45695a]"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <p className="font-semibold">{cand.front}</p>
                                    <p className="text-[10px] opacity-75">{cand.back}</p>
                                  </div>
                                </label>
                              );
                            })}
                            <button
                              type="button"
                              disabled={Boolean(savedCardMsgIds[msg.id])}
                              onClick={() => saveMessageFlashcardCandidates(msg.id, msg.flashcardCandidates!)}
                              className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-3 py-1 text-[10px] font-semibold text-white disabled:opacity-55"
                            >
                              {savedCardMsgIds[msg.id] ? 'Saved to Academic Studio ✓' : 'Save Selected Flashcards'}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                    {busy && <p className="py-2 text-center text-xs opacity-65">Thinking thoughtfully…</p>}
                    <div ref={threadEndRef} />
                  </div>
                )}
              </div>
            </>
          )}

          {modalTab === 'memory' && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-current/15 p-3">
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider opacity-70">
                  Starter Focus Templates
                </p>
                <div className="grid gap-1.5 sm:grid-cols-3">
                  {MEMORY_TEMPLATES.map((tpl: { id: MemoryTemplateId; name: string; subtitle: string }) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setMemories(applyMemoryTemplate(tpl.id));
                        setNotice(`Loaded "${tpl.name}" template into Memory Bank.`);
                      }}
                      className="rounded-xl border border-current/15 p-2 text-left hover:border-[#45695a]"
                    >
                      <p className="text-[11px] font-bold text-[#45695a]">{tpl.name}</p>
                      <p className={`mt-0.5 text-[10px] leading-snug ${subText}`}>{tpl.subtitle}</p>
                    </button>
                  ))}
                </div>
              </div>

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

          {modalTab === 'vocation' && (
            <WednesdayVocationalSpine
              educationStage={educationStage}
              onSendToCompanion={promptText => {
                setQuestion(promptText);
                setModalTab('companion');
              }}
              onSaveToNotes={(title, body) => onSaveAsNote(title, body)}
            />
          )}

          {modalTab === 'controls' && (
            <div className="space-y-3">
              <div className="space-y-3 rounded-2xl border border-current/15 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">{t('quietFocusTitle')}</p>
                    <p className={`text-[11px] ${subText}`}>Soften task counts &amp; deadline noise while keeping Scripture, Prayers &amp; Notes bright (zero data lost)</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={quietFocus}
                    onClick={() => {
                      const next = !quietFocus;
                      setQuietFocus(next);
                      saveQuietFocusMode(next);
                    }}
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                      quietFocus ? 'bg-[#45695a] text-white' : 'border border-current/20 opacity-80'
                    }`}
                  >
                    {quietFocus ? t('quietOn') : t('normalLabel')}
                  </button>
                </div>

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
                    <p className="font-semibold">{t('voiceOutputLabel')}</p>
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

                <div className="space-y-2 rounded-xl border border-current/15 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold">{t('favoriteTeamsTitle')}</p>
                    <button type="button" onClick={() => setFavTeams(resetFavoriteTeams())} className="rounded-full border border-current/20 px-2.5 py-0.5 text-[10px] font-semibold">
                      {t('resetTeamsBtn')}
                    </button>
                  </div>
                  <p className={`text-[10px] ${subText}`}>{t('favoriteTeamsDesc')}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {favTeams.map(team => (
                      <span key={team} className="inline-flex items-center gap-1 rounded-full bg-[#45695a]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#2f5d4b] dark:text-[#9ad4b5]">
                        {team}
                        <button type="button" aria-label={`Remove ${team}`} onClick={() => setFavTeams(saveFavoriteTeams(favTeams.filter(x => x !== team)))} className="ml-0.5 opacity-70 hover:opacity-100">×</button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      value={newTeamInput}
                      onChange={e => setNewTeamInput(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' && newTeamInput.trim()) {
                          e.preventDefault();
                          setFavTeams(saveFavoriteTeams([...favTeams, newTeamInput.trim()]));
                          setNewTeamInput('');
                        }
                      }}
                      placeholder={t('addTeamPh')}
                      className={`min-w-0 flex-1 rounded-lg border px-2.5 py-1 text-xs outline-none ${inputCls}`}
                    />
                    <button
                      type="button"
                      disabled={!newTeamInput.trim()}
                      onClick={() => { setFavTeams(saveFavoriteTeams([...favTeams, newTeamInput.trim()])); setNewTeamInput(''); }}
                      className="rounded-lg bg-[#45695a] px-3 py-1 text-xs font-semibold text-white disabled:opacity-45"
                    >
                      {t('add')}
                    </button>
                  </div>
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
                      Gemini API Key (AIza… or AQ.…, stored on-device)
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="password"
                        value={apiKey}
                        onChange={e => handleKeyChange(e.target.value)}
                        placeholder="Paste Gemini API key…"
                        className={`min-w-0 flex-1 rounded-xl border px-3 py-2 text-xs outline-none ${inputCls}`}
                      />
                      <button
                        type="button"
                        disabled={testingConn || !apiKey.trim()}
                        onClick={() => void handleTestConnection()}
                        className="shrink-0 rounded-xl border border-[#45695a] px-3 py-2 text-xs font-semibold text-[#45695a] hover:bg-[#45695a]/10 disabled:opacity-50"
                      >
                        {testingConn ? 'Testing…' : 'Test Connection'}
                      </button>
                    </div>
                    {connResult && (
                      <p className={`mt-1.5 text-[11px] font-semibold ${connResult.ok ? 'text-[#45695a]' : 'text-[#b24b3a]'}`}>
                        {connResult.message}
                      </p>
                    )}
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

          {modalTab === 'games' && (
            <WednesdayParlor
              activeGame={activeGame}
              onSelectGame={onSelectGame}
              closetOpen={gameClosetOpen}
              onToggleCloset={onToggleGameCloset}
              onSaveToNotes={onSaveAsNote}
            />
          )}
        </div>
    </SpatialRoomShell>
  );
}
