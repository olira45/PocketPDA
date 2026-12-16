import { useEffect, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { GraduationCap, Maximize2, Mic, Plus, Send, Sparkles, Square, Undo2, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { getBooks, type Book } from '../lib/library-db';
import { loadPdaStore, loadStudyPrefs, savePdaStore, toLocalDateIso, type PdaNote } from '../lib/pda-db';
import WednesdayRichText, { stripMarkdownSyntax } from './WednesdayRichText';
import { getWednesdayAssistantState } from '../lib/study-helper';
import { useTheme } from '../lib/theme';
import {
  startListening,
  stopAllVoice,
  subscribeVoiceState,
  type VoiceStatusSnapshot,
} from '../lib/voice-service';
import {
  appendDeskTurn,
  dispatchWednesdayAction,
  executeWednesdayUndo,
  getActiveDeskSnapshot,
  getDeskThreadState,
  markDeskTurnUndone,
  runWednesdayCommand,
  speakWednesdayReply,
  subscribeActiveDesk,
  subscribeDeskThread,
  type ActiveDeskSnapshot,
  type DeskThreadState,
  type WednesdaySummonDetail,
} from '../lib/wednesday';

const BUBBLE_POS_KEY = 'pocket-library-bubble-pos-v2';

interface SavedRatioPos {
  rx: number;
  ry: number;
}

function loadSavedRatioPos(): SavedRatioPos {
  try {
    const raw = localStorage.getItem(BUBBLE_POS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<SavedRatioPos>;
      if (typeof p.rx === 'number' && typeof p.ry === 'number') {
        return { rx: Math.min(0.98, Math.max(0.02, p.rx)), ry: Math.min(0.86, Math.max(0.08, p.ry)) };
      }
    }
  } catch {}
  return { rx: 0.98, ry: 0.84 };
}

function clampBubbleCoords(x: number, y: number): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 24, y: 24 };
  const size = 56;
  const margin = 12;
  const dockClearance = 82;
  const maxX = Math.max(margin, window.innerWidth - size - margin);
  const maxY = Math.max(margin + 44, window.innerHeight - size - dockClearance);
  return {
    x: Math.min(maxX, Math.max(margin, x)),
    y: Math.min(maxY, Math.max(margin + 42, y)),
  };
}

export default function FloatingWednesdayBubble() {
  const { isDark } = useTheme();
  const { lang } = useI18n();
  const [voiceSnap, setVoiceSnap] = useState<VoiceStatusSnapshot>({
    state: 'idle',
    source: '',
    transcript: '',
    error: '',
  });
  const [ratioPos, setRatioPos] = useState<SavedRatioPos>(loadSavedRatioPos);
  const [coords, setCoords] = useState<{ x: number; y: number }>(() => {
    if (typeof window === 'undefined') return { x: 24, y: 24 };
    const r = loadSavedRatioPos();
    return clampBubbleCoords(r.rx * (window.innerWidth - 48), r.ry * (window.innerHeight - 48));
  });
  const [panelOpen, setPanelOpen] = useState(false);
  const [edgeTucked, setEdgeTucked] = useState(false);
  const [summonContext, setSummonContext] = useState<WednesdaySummonDetail | null>(null);
  const [cmdInput, setCmdInput] = useState('');
  const [thread, setThread] = useState<DeskThreadState>(getDeskThreadState);
  const [deskSnap, setDeskSnap] = useState<ActiveDeskSnapshot>(getActiveDeskSnapshot);
  const [books, setBooks] = useState<Book[]>([]);
  const [voiceError, setVoiceError] = useState('');
  const [noteToast, setNoteToast] = useState('');
  const [busy, setBusy] = useState(false);

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const executePromptRef = useRef<(text: string) => Promise<void>>(async () => {});

  useEffect(() => subscribeVoiceState(setVoiceSnap), []);
  useEffect(() => subscribeDeskThread(setThread), []);
  useEffect(() => subscribeActiveDesk(setDeskSnap), []);

  useEffect(() => {
    if (panelOpen) {
      void getBooks().then(setBooks).catch(() => {});
    }
  }, [panelOpen]);

  useEffect(() => {
    const onResize = () => {
      setCoords(
        clampBubbleCoords(
          ratioPos.rx * (window.innerWidth - 48),
          ratioPos.ry * (window.innerHeight - 48)
        )
      );
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [ratioPos]);

  useEffect(() => {
    const onSummon = (ev: Event) => {
      const detail = (ev as CustomEvent<WednesdaySummonDetail>).detail || {};
      setSummonContext(detail);
      setPanelOpen(true);
      if (detail.prompt) {
        if (detail.autoSend) {
          void executePromptRef.current(detail.prompt);
        } else {
          setCmdInput(detail.prompt);
        }
      }
    };
    window.addEventListener('pocket-wednesday-summon', onSummon);
    return () => window.removeEventListener('pocket-wednesday-summon', onSummon);
  }, []);

  async function executePrompt(text: string) {
    const clean = text.trim();
    if (!clean) return;
    setVoiceError('');
    setNoteToast('');
    setBusy(true);
    try {
      const loadedBooks = books.length ? books : await getBooks().catch(() => []);
      if (loadedBooks.length && books.length === 0) setBooks(loadedBooks);
      const res = await runWednesdayCommand(clean, {
        lang,
        books: loadedBooks,
        store: loadPdaStore(),
        deskSnapshot: deskSnap,
        recentTurns: thread.messages,
        lastActiveTopic: thread.lastActiveTopic,
        lastReferencedSource: thread.lastReferencedSource,
        testMyGraspPending: thread.testMyGraspPending,
      });
      appendDeskTurn(clean, {
        text: res.text,
        usedAi: res.usedAi,
        modeLabel: 'W.E.D.N.E.S.D.A.Y. Offline Assistant',
        topic: res.topic,
        referencedSource: res.referencedSource,
        undo: res.undo,
        testMyGraspPending: res.testMyGraspPending,
        restReminderShown: res.restReminderShown,
      });
      if (res.action) dispatchWednesdayAction(res.action);
      speakWednesdayReply(res.spokenText, lang);
    } finally {
      setBusy(false);
    }
  }

  executePromptRef.current = executePrompt;

  async function handleBubbleTap() {
    if (voiceSnap.state === 'listening' || voiceSnap.state === 'speaking') {
      stopAllVoice();
      return;
    }
    setPanelOpen(true);
    const res = await startListening(lang);
    if (res.ok && res.transcript) {
      setCmdInput(res.transcript);
      await executePrompt(res.transcript);
    } else if (res.error) {
      setVoiceError(res.error);
    }
  }

  function onPointerDown(e: ReactPointerEvent<HTMLButtonElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: coords.x,
      origY: coords.y,
      moved: false,
    };
  }

  function onPointerMove(e: ReactPointerEvent<HTMLButtonElement>) {
    const d = dragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) d.moved = true;
    if (!d.moved) return;
    setCoords(clampBubbleCoords(d.origX + dx, d.origY + dy));
  }

  function onPointerUp(e: ReactPointerEvent<HTMLButtonElement>) {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;
    if (!d.moved) {
      void handleBubbleTap();
      return;
    }
    const midX = window.innerWidth / 2;
    const snapX = coords.x + 24 < midX ? 12 : Math.max(12, window.innerWidth - 60);
    const clamped = clampBubbleCoords(snapX, coords.y);
    setCoords(clamped);
    const nextRatio: SavedRatioPos = {
      rx: clamped.x / Math.max(1, window.innerWidth - 48),
      ry: clamped.y / Math.max(1, window.innerHeight - 48),
    };
    setRatioPos(nextRatio);
    try {
      localStorage.setItem(BUBBLE_POS_KEY, JSON.stringify(nextRatio));
    } catch {}
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!cmdInput.trim()) return;
    const q = cmdInput;
    setCmdInput('');
    void executePrompt(q);
  }

  function postReplyToNotes(titleHint: string, body: string) {
    const store = loadPdaStore();
    const now = Date.now();
    const item: PdaNote = {
      id: crypto.randomUUID(),
      title: `Wednesday: ${(titleHint || 'Desk Reply').slice(0, 44)}`,
      body,
      kind: 'note',
      date: toLocalDateIso(),
      pinned: false,
      tags: ['study-helper', 'wednesday'],
      createdAt: now,
      updatedAt: now,
    };
    savePdaStore({ ...store, notes: [item, ...store.notes] });
    dispatchWednesdayAction({ type: 'store-updated' });
    setNoteToast('Posted reply to Notes.');
  }

  const isActive = voiceSnap.state === 'listening' || voiceSnap.state === 'speaking';
  const hiddenCompletely =
    deskSnap.activeModal === 'wednesday' || Boolean(deskSnap.sideClosetOpen);
  if (hiddenCompletely) {
    return null;
  }

  // Inside any SpatialRoomShell modal/game/form, hide the bottom-right bubble
  // so Save / Unseal buttons stay unobstructed; Wednesday docks cleanly to the top header pill.
  const dockedInsideRoom = (deskSnap.openRoomCount ?? 0) > 0;
  const openOnLeft = typeof window !== 'undefined' && coords.x > window.innerWidth / 2;
  const openAbove = typeof window !== 'undefined' && coords.y > window.innerHeight / 2;
  const latestWedIdx = [...thread.messages].map((m, idx) => ({ m, idx })).reverse().find(x => x.m.role === 'wednesday')?.idx ?? -1;
  const latestWed = latestWedIdx >= 0 ? thread.messages[latestWedIdx] : null;
  const latestUser = latestWedIdx > 0 ? thread.messages[latestWedIdx - 1] : null;
  const studyPrefs = loadStudyPrefs();
  const assistantState = getWednesdayAssistantState(studyPrefs.localOnly);
  const isNudgeMode = summonContext?.mode === 'nudge';

  const panelPositionStyle = dockedInsideRoom
    ? { top: '56px', right: '12px' }
    : {
        left: openOnLeft ? undefined : Math.max(12, coords.x),
        right: openOnLeft ? Math.max(12, window.innerWidth - coords.x - 54) : undefined,
        top: openAbove ? undefined : Math.min(window.innerHeight - 280, coords.y + 62),
        bottom: openAbove ? Math.min(window.innerHeight - 280, window.innerHeight - coords.y + 10) : undefined,
      };

  return (
    <>
      {panelOpen && (
        <div
          style={panelPositionStyle}
          className={`fixed z-[55] w-[min(92vw,360px)] rounded-2xl border p-3 shadow-2xl backdrop-blur-md ${
            isDark
              ? 'border-white/15 bg-[#1b2923]/95 text-[#e6e4d8]'
              : 'border-[#dcd7c5] bg-[#fffdf7]/95 text-[#263e37]'
          }`}
        >
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#45695a] dark:text-[#8fd0b0]">
                <Sparkles size={12} />
                Wednesday · {voiceSnap.state === 'listening' ? 'Listening…' : voiceSnap.state === 'speaking' ? 'Speaking' : dockedInsideRoom ? (summonContext?.roomTitle || deskSnap.activeRoomTitle || 'Docked') : 'Standby'}
              </span>
              <p className="whitespace-normal break-words text-[9px] font-semibold uppercase tracking-wide opacity-65">{assistantState.label}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {isActive && (
                <button
                  type="button"
                  onClick={stopAllVoice}
                  className="rounded-full bg-[#b24b3a] px-2 py-0.5 text-[10px] font-semibold text-white"
                >
                  Stop
                </button>
              )}
              <button
                type="button"
                aria-label="Open full Wednesday Companion"
                title="Open Full Desk"
                onClick={() => {
                  setPanelOpen(false);
                  dispatchWednesdayAction({ type: 'open-memory' });
                }}
                className="rounded-full p-1 hover:bg-black/5"
              >
                <Maximize2 size={12} />
              </button>
              <button
                type="button"
                aria-label="Close Wednesday bar"
                onClick={() => setPanelOpen(false)}
                className="rounded-full p-1 hover:bg-black/5"
              >
                <X size={13} />
              </button>
            </div>
          </div>

              <div className="mb-2 flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void executePrompt('Spin the Golden Orb')}
                  className="rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-bold text-slate-950 hover:bg-amber-400"
                >
                  ✦ Spin Golden Orb
                </button>
              </div>
              {deskSnap.readerBook && (
            <div className="mb-2 flex flex-wrap items-center gap-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => void executePrompt('Summarize this page')}
                className="rounded-full border border-[#45695a]/35 bg-[#45695a]/10 px-2 py-0.5 text-[10px] font-semibold text-[#45695a] dark:text-[#8fd0b0]"
              >
                Summarize p.{deskSnap.readerBook.currentPage}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void executePrompt('Make flashcards from this page')}
                className="rounded-full border border-current/20 px-2 py-0.5 text-[10px] font-semibold"
              >
                + Cards
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void executePrompt('Teach it back')}
                className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2 py-0.5 text-[10px] font-semibold"
              >
                <GraduationCap size={10} /> Teach-Back
              </button>
            </div>
          )}

          {dockedInsideRoom && !deskSnap.readerBook && (
            <div className="mb-2 flex flex-wrap items-center gap-1">
              {isNudgeMode ? (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void executePrompt(
                        `Give me a calm non-spoiler Socratic nudge for ${summonContext?.roomTitle || deskSnap.activeRoomTitle || 'this puzzle'} without giving away the answer.`
                      )
                    }
                    className="rounded-full border border-[#45695a]/35 bg-[#45695a]/10 px-2 py-0.5 text-[10px] font-semibold text-[#45695a] dark:text-[#8fd0b0]"
                  >
                    Non-spoiler nudge
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void executePrompt(
                        `Explain the thinking skill behind ${summonContext?.roomTitle || deskSnap.activeRoomTitle || 'this game'} in plain everyday words without spoiling the answer.`
                      )
                    }
                    className="rounded-full border border-current/20 px-2 py-0.5 text-[10px] font-semibold"
                  >
                    Plain-English tip
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void executePrompt('Explain simply what I am working on here')}
                    className="rounded-full border border-[#45695a]/35 bg-[#45695a]/10 px-2 py-0.5 text-[10px] font-semibold text-[#45695a] dark:text-[#8fd0b0]"
                  >
                    Explain simply
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void executePrompt('Teach it back')}
                    className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2 py-0.5 text-[10px] font-semibold"
                  >
                    <GraduationCap size={10} /> Teach-Back
                  </button>
                </>
              )}
            </div>
          )}

          {voiceSnap.state === 'listening' && voiceSnap.transcript && (
            <p className="mb-2 rounded-xl bg-[#45695a]/10 px-2.5 py-1.5 text-xs italic">
              “{voiceSnap.transcript}”
            </p>
          )}

          {voiceError && (
            <p className="mb-2 rounded-xl bg-[#fbede7] px-2.5 py-1.5 text-[11px] text-[#874c3e]">{voiceError}</p>
          )}

          {noteToast && (
            <p className="mb-2 rounded-xl bg-[#45695a]/15 px-2.5 py-1 text-[11px] font-semibold text-[#45695a] dark:text-[#8fd0b0]">{noteToast}</p>
          )}

          {(busy || latestWed) && (
            <div className="mb-2 max-h-44 overflow-y-auto rounded-xl border border-current/10 px-2.5 py-2 text-xs leading-relaxed">
              {busy ? (
                'Working on it…'
              ) : latestWed ? (
                <>
                  <div className="whitespace-pre-wrap">
                    <WednesdayRichText
                      text={latestWed.text}
                      books={books}
                      onNavigate={() => setPanelOpen(false)}
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {latestWed.undo && (
                      <button
                        type="button"
                        disabled={latestWed.undone}
                        onClick={() => {
                          if (latestWed.undo && executeWednesdayUndo(latestWed.undo)) {
                            markDeskTurnUndone(latestWed.id);
                          }
                        }}
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          latestWed.undone ? 'border border-current/15 opacity-55' : 'bg-[#a66854] text-white'
                        }`}
                      >
                        <Undo2 size={10} /> {latestWed.undone ? 'Undone ✓' : 'Undo'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => postReplyToNotes(latestUser?.text || 'Desk Reply', stripMarkdownSyntax(latestWed.text))}
                      className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-2 py-0.5 text-[10px] font-semibold text-white"
                    >
                      <Plus size={10} /> Post Reply to Notes
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex gap-1.5">
            <button
              type="button"
              onClick={() => void handleBubbleTap()}
              aria-label={isActive ? 'Stop voice' : 'Listen with voice'}
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl border ${
                voiceSnap.state === 'listening'
                  ? 'border-[#b24b3a] bg-[#b24b3a] text-white'
                  : 'border-current/20'
              }`}
            >
              {isActive ? <Square size={12} fill="currentColor" /> : <Mic size={14} />}
            </button>
            <input
              type="text"
              value={cmdInput}
              onChange={e => setCmdInput(e.target.value)}
              placeholder="Tell or ask Wednesday…"
              className={`min-w-0 flex-1 rounded-xl border px-2.5 py-1.5 text-xs outline-none ${
                isDark
                  ? 'border-white/15 bg-black/25 text-[#e6e4d8] placeholder:text-[#7e8f85]'
                  : 'border-[#dfd9c7] bg-white text-[#263e37] placeholder:text-[#9aa49d]'
              }`}
            />
            <button
              type="submit"
              disabled={busy || !cmdInput.trim()}
              aria-label="Send command"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#45695a] text-white disabled:opacity-45"
            >
              <Send size={13} />
            </button>
          </form>
        </div>
      )}

      {!dockedInsideRoom && (
        edgeTucked ? (
          <button
            type="button"
            data-testid="floating-wednesday-tucked-pill"
            aria-label="Expand W.E.D.N.E.S.D.A.Y. orb"
            title="Show W.E.D.N.E.S.D.A.Y. orb"
            onClick={() => setEdgeTucked(false)}
            style={{ top: `${Math.min(coords.y, typeof window !== 'undefined' ? window.innerHeight - 130 : 320)}px` }}
            className="fixed right-0 z-40 flex h-10 w-7 items-center justify-center rounded-l-full border border-r-0 border-amber-400/70 bg-[#0b101b]/95 text-[11px] font-black text-amber-300 shadow-lg hover:w-9 transition-all"
          >
            W
          </button>
        ) : (
          <div
            style={{ left: `${coords.x}px`, top: `${coords.y}px` }}
            className="fixed z-40 flex flex-col items-end"
          >
            <button
              type="button"
              aria-label="Tuck Wednesday orb to edge"
              title="Tuck to edge"
              onClick={(e) => {
                e.stopPropagation();
                setEdgeTucked(true);
              }}
              className="mb-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-white/25 bg-[#0b101b]/90 text-[10px] font-bold leading-none text-slate-200 hover:bg-slate-800"
            >
              −
            </button>
            <button
              type="button"
              data-testid="floating-wednesday-bubble"
              aria-label={isActive ? 'Stop Wednesday voice' : 'Activate Wednesday voice companion (draggable)'}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              style={{ touchAction: 'none' }}
              className={`flex h-12 w-12 select-none items-center justify-center overflow-hidden rounded-full border-2 bg-[#0b101b] p-0 shadow-xl transition-transform ${voiceSnap.state === 'listening' ? 'scale-105 border-rose-400 shadow-rose-500/40' : voiceSnap.state === 'speaking' || busy ? 'scale-105 border-amber-300 shadow-amber-400/60' : 'border-amber-400/80 shadow-amber-500/35 hover:scale-105'}`}
            >
              {isActive || busy ? (
                <video src="/packs/wednesday-orb/wednesday-orb-loop.webm" poster="/packs/wednesday-orb/wednesday-orb-512.webp" autoPlay loop muted playsInline className="h-full w-full object-cover" />
              ) : (
                <img src="/packs/wednesday-orb/wednesday-orb-512.webp" alt="W.E.D.N.E.S.D.A.Y. Golden Orb" className="h-full w-full object-cover" />
              )}
            </button>
          </div>
        )
      )}
    </>
  );
}
