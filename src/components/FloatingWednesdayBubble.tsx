import { useEffect, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { Mic, Plus, Send, Sparkles, Square, Undo2, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { getBooks, type Book } from '../lib/library-db';
import { loadPdaStore, savePdaStore, toLocalDateIso, type PdaNote } from '../lib/pda-db';
import WednesdayRichText, { stripMarkdownSyntax } from './WednesdayRichText';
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

  // Inside any SpatialRoomShell modal/game/form, hide the floating orb
  // so Save / Unseal buttons stay unobstructed; Wednesday docks cleanly to the top header pill.
  const dockedInsideRoom = (deskSnap.openRoomCount ?? 0) > 0;
  const latestWedIdx = [...thread.messages].map((m, idx) => ({ m, idx })).reverse().find(x => x.m.role === 'wednesday')?.idx ?? -1;
  const latestWed = latestWedIdx >= 0 ? thread.messages[latestWedIdx] : null;
  const latestUser = latestWedIdx > 0 ? thread.messages[latestWedIdx - 1] : null;
  const isNudgeMode = summonContext?.mode === 'nudge';

  const screenHelpPrompt = deskSnap.readerBook
    ? `Summarize page ${deskSnap.readerBook.currentPage} and explain simply what I am reading.`
    : isNudgeMode
      ? `Give me a calm non-spoiler Socratic nudge for ${summonContext?.roomTitle || deskSnap.activeRoomTitle || 'this puzzle'} without giving away the answer.`
      : dockedInsideRoom
        ? `Explain simply what I am working on in ${summonContext?.roomTitle || deskSnap.activeRoomTitle || 'this screen'}.`
        : 'Explain simply what I am working on here';

  return (
    <>
      {panelOpen && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setPanelOpen(false)}
            className="fixed inset-0 z-[54] bg-black/35"
          />
          <div
            role="dialog"
            aria-label="W.E.D.N.E.S.D.A.Y. Assistant"
            className={`fixed inset-x-0 bottom-0 z-[55] mx-auto w-full max-w-lg rounded-t-3xl border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl backdrop-blur-xl ${
              isDark
                ? 'border-white/15 bg-[#1b2923]/95 text-[#e6e4d8]'
                : 'border-[#dcd7c5] bg-[#fffdf7]/95 text-[#263e37]'
            }`}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-current/25" aria-hidden="true" />

            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#45695a] dark:text-[#8fd0b0]">
                <Sparkles size={13} />
                W.E.D.N.E.S.D.A.Y.
              </span>
              <div className="flex shrink-0 items-center gap-1.5">
                {isActive && (
                  <button
                    type="button"
                    onClick={stopAllVoice}
                    className="rounded-full bg-[#b24b3a] px-2.5 py-0.5 text-[11px] font-semibold text-white"
                  >
                    Stop
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Close Wednesday sheet"
                  onClick={() => setPanelOpen(false)}
                  className="rounded-full p-1 hover:bg-black/5"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            {voiceSnap.state === 'listening' && voiceSnap.transcript && (
              <p className="mb-2.5 rounded-xl bg-[#45695a]/10 px-3 py-1.5 text-xs italic">
                “{voiceSnap.transcript}”
              </p>
            )}

            {voiceError && (
              <p className="mb-2.5 rounded-xl bg-[#fbede7] px-3 py-1.5 text-[11px] text-[#874c3e]">{voiceError}</p>
            )}

            {noteToast && (
              <p className="mb-2.5 rounded-xl bg-[#45695a]/15 px-3 py-1.5 text-[11px] font-semibold text-[#45695a] dark:text-[#8fd0b0]">{noteToast}</p>
            )}

            {(busy || latestWed) && (
              <div className="mb-3 max-h-48 overflow-y-auto rounded-2xl border border-current/10 px-3 py-2.5 text-xs leading-relaxed">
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
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {latestWed.undo && (
                        <button
                          type="button"
                          disabled={latestWed.undone}
                          onClick={() => {
                            if (latestWed.undo && executeWednesdayUndo(latestWed.undo)) {
                              markDeskTurnUndone(latestWed.id);
                            }
                          }}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                            latestWed.undone ? 'border border-current/15 opacity-55' : 'bg-[#a66854] text-white'
                          }`}
                        >
                          <Undo2 size={10} /> {latestWed.undone ? 'Undone ✓' : 'Undo'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => postReplyToNotes(latestUser?.text || 'Desk Reply', stripMarkdownSyntax(latestWed.text))}
                        className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-2.5 py-1 text-[10px] font-semibold text-white"
                      >
                        <Plus size={10} /> Post Reply to Notes
                      </button>
                    </div>
                  </>
                ) : null}
              </div>
            )}

            <div className="mb-2.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void executePrompt(screenHelpPrompt)}
                className="rounded-full border border-[#45695a]/35 bg-[#45695a]/10 px-3 py-1.5 text-xs font-semibold text-[#45695a] dark:text-[#8fd0b0]"
              >
                Help with this screen
              </button>
              <button
                type="button"
                onClick={() => {
                  setPanelOpen(false);
                  dispatchWednesdayAction({ type: 'open-memory' });
                }}
                className="rounded-full border border-current/20 px-3 py-1.5 text-xs font-semibold"
              >
                Open Full W.E.D.N.E.S.D.A.Y.
              </button>
            </div>

            {deskSnap.readerBook && (
              <div className="mb-3 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void executePrompt('Summarize this page')}
                  className="rounded-full border border-current/15 px-2.5 py-1 text-[10px] font-semibold opacity-85 hover:opacity-100"
                >
                  Summarize p.{deskSnap.readerBook.currentPage}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void executePrompt('Spin the Golden Orb')}
                  className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[10px] font-semibold text-amber-800 dark:text-amber-300"
                >
                  ✦ Spin Golden Orb
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex gap-2">
              <button
                type="button"
                onClick={() => void handleBubbleTap()}
                aria-label={isActive ? 'Stop voice' : 'Listen with voice'}
                className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl border ${
                  voiceSnap.state === 'listening'
                    ? 'border-[#b24b3a] bg-[#b24b3a] text-white'
                    : 'border-current/20'
                }`}
              >
                {isActive ? <Square size={14} fill="currentColor" /> : <Mic size={16} />}
              </button>
              <input
                type="text"
                value={cmdInput}
                onChange={e => setCmdInput(e.target.value)}
                placeholder="Ask or tell Wednesday…"
                className={`min-w-0 flex-1 rounded-2xl border px-3.5 py-2 text-sm outline-none ${
                  isDark
                    ? 'border-white/15 bg-black/25 text-[#e6e4d8] placeholder:text-[#7e8f85]'
                    : 'border-[#dfd9c7] bg-white text-[#263e37] placeholder:text-[#9aa49d]'
                }`}
              />
              <button
                type="submit"
                disabled={busy || !cmdInput.trim()}
                aria-label="Send command"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[#45695a] text-white disabled:opacity-45"
              >
                <Send size={15} />
              </button>
            </form>
          </div>
        </>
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
              style={{ touchAction: 'none', background: 'transparent', border: 'none' }}
              className={`flex h-12 w-12 select-none items-center justify-center overflow-hidden rounded-full border-0 bg-transparent p-0 transition-transform ${voiceSnap.state === 'listening' ? 'scale-105' : voiceSnap.state === 'speaking' || busy ? 'scale-105 animate-pulse' : 'hover:scale-105'}`}
            >
              <span
                className="block h-full w-full overflow-hidden rounded-full"
                style={{
                  WebkitMaskImage: 'radial-gradient(circle, #000 66%, transparent 100%)',
                  maskImage: 'radial-gradient(circle, #000 66%, transparent 100%)',
                }}
              >
                {isActive || busy ? (
                  <video src="/packs/wednesday-orb/wednesday-orb-loop.webm" poster="/packs/wednesday-orb/wednesday-orb-512.webp" autoPlay loop muted playsInline className="h-full w-full object-cover" />
                ) : (
                  <img src="/packs/wednesday-orb/wednesday-orb-512.webp" alt="W.E.D.N.E.S.D.A.Y. Golden Orb" className="h-full w-full object-cover" />
                )}
              </span>
            </button>
          </div>
        )
      )}
    </>
  );
}
