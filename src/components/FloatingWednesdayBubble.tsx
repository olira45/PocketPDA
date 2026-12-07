import { useEffect, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { Maximize2, Mic, Plus, Send, Sparkles, Square, Undo2, X } from 'lucide-react';
import { useI18n } from '../lib/i18n';
import { getBooks, type Book } from '../lib/library-db';
import { loadGeminiApiKey, loadPdaStore, loadStudyPrefs, savePdaStore, toLocalDateIso, type PdaNote } from '../lib/pda-db';
import { parseTextWithCitations } from '../lib/source-notebook';
import { getWednesdayBrainState } from '../lib/study-helper';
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
        return { rx: Math.min(0.98, Math.max(0.02, p.rx)), ry: Math.min(0.96, Math.max(0.08, p.ry)) };
      }
    }
  } catch {}
  return { rx: 0.98, ry: 0.94 };
}

function clampBubbleCoords(x: number, y: number): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 24, y: 24 };
  const size = 48;
  const margin = 12;
  const maxX = Math.max(margin, window.innerWidth - size - margin);
  const maxY = Math.max(margin, window.innerHeight - size - margin);
  return {
    x: Math.min(maxX, Math.max(margin, x)),
    y: Math.min(maxY, Math.max(margin, y)),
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
        modeLabel: res.usedAi ? 'Hybrid Brain · Gemini 2.5' : 'Wednesday On-Device',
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

  function resolveBookIdByTitle(title: string): string | undefined {
    const low = title.trim().toLowerCase();
    return (
      books.find(b => b.title.toLowerCase() === low)?.id ||
      books.find(b => b.title.toLowerCase().includes(low) || low.includes(b.title.toLowerCase()))?.id
    );
  }

  const isActive = voiceSnap.state === 'listening' || voiceSnap.state === 'speaking';
  const openOnLeft = typeof window !== 'undefined' && coords.x > window.innerWidth / 2;
  const openAbove = typeof window !== 'undefined' && coords.y > window.innerHeight / 2;
  const latestWedIdx = [...thread.messages].map((m, idx) => ({ m, idx })).reverse().find(x => x.m.role === 'wednesday')?.idx ?? -1;
  const latestWed = latestWedIdx >= 0 ? thread.messages[latestWedIdx] : null;
  const latestUser = latestWedIdx > 0 ? thread.messages[latestWedIdx - 1] : null;
  const studyPrefs = loadStudyPrefs();
  const brain = getWednesdayBrainState(studyPrefs.localOnly, loadGeminiApiKey());

  return (
    <>
      {panelOpen && (
        <div
          style={{
            left: openOnLeft ? undefined : Math.max(12, coords.x),
            right: openOnLeft ? Math.max(12, window.innerWidth - coords.x - 54) : undefined,
            top: openAbove ? undefined : Math.min(window.innerHeight - 280, coords.y + 62),
            bottom: openAbove ? Math.min(window.innerHeight - 280, window.innerHeight - coords.y + 10) : undefined,
          }}
          className={`fixed z-40 w-[min(92vw,350px)] rounded-2xl border p-3 shadow-2xl backdrop-blur-md ${
            isDark
              ? 'border-white/15 bg-[#1b2923]/95 text-[#e6e4d8]'
              : 'border-[#dcd7c5] bg-[#fffdf7]/95 text-[#263e37]'
          }`}
        >
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#45695a]">
                <Sparkles size={12} />
                Wednesday · {voiceSnap.state === 'listening' ? 'Listening…' : voiceSnap.state === 'speaking' ? 'Speaking' : 'Standby'}
              </span>
              <p className="truncate text-[9px] font-semibold uppercase tracking-wide opacity-65">{brain.label}</p>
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

          {deskSnap.readerBook && (
            <div className="mb-2 flex flex-wrap items-center gap-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => void executePrompt('Summarize this page')}
                className="rounded-full border border-[#45695a]/35 bg-[#45695a]/10 px-2 py-0.5 text-[10px] font-semibold text-[#45695a]"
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
                onClick={() => void executePrompt('Define tough words here')}
                className="rounded-full border border-current/20 px-2 py-0.5 text-[10px] font-semibold"
              >
                Tough words
              </button>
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
            <p className="mb-2 rounded-xl bg-[#45695a]/15 px-2.5 py-1 text-[11px] font-semibold text-[#45695a]">{noteToast}</p>
          )}

          {(busy || latestWed) && (
            <div className="mb-2 max-h-40 overflow-y-auto rounded-xl border border-current/10 px-2.5 py-2 text-xs leading-relaxed">
              {busy ? (
                'Working on it…'
              ) : latestWed ? (
                <>
                  <div className="whitespace-pre-wrap">
                    {parseTextWithCitations(latestWed.text).map((seg, i) => {
                      if (seg.type === 'citation' && seg.page && seg.bookTitle) {
                        const targetId = resolveBookIdByTitle(seg.bookTitle);
                        if (targetId) {
                          return (
                            <button
                              key={i}
                              type="button"
                              onClick={() => {
                                setPanelOpen(false);
                                dispatchWednesdayAction({ type: 'open-book-page', bookId: targetId, page: seg.page! });
                              }}
                              className="mx-0.5 inline-flex items-center rounded bg-[#45695a] px-1.5 py-0.5 text-[10px] font-bold text-white"
                            >
                              {seg.raw}
                            </button>
                          );
                        }
                      }
                      return <span key={i}>{seg.raw}</span>;
                    })}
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
                      onClick={() => postReplyToNotes(latestUser?.text || 'Desk Reply', latestWed.text)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#45695a] px-2 py-0.5 text-[10px] font-semibold text-white"
                    >
                      <Plus size={10} /> + Post Reply to Notes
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

      <button
        type="button"
        data-testid="floating-wednesday-bubble"
        aria-label={isActive ? 'Stop Wednesday voice' : 'Activate Wednesday voice companion (draggable)'}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        style={{ left: `${coords.x}px`, top: `${coords.y}px`, touchAction: 'none' }}
        className={`fixed z-40 flex h-12 w-12 select-none items-center justify-center rounded-full border-2 shadow-xl transition-colors ${
          voiceSnap.state === 'listening'
            ? 'border-white bg-[#b24b3a] text-white'
            : voiceSnap.state === 'speaking'
              ? 'border-white bg-[#36594d] text-white'
              : 'border-white/60 bg-[#45695a] text-white hover:bg-[#3b5c4e]'
        }`}
      >
        <div className="flex h-5 items-center gap-[3px]" aria-hidden="true">
          <span className={`w-[3px] rounded-full bg-white ${isActive ? 'h-5 wave-bar' : 'h-2.5'}`} style={{ animationDelay: '0ms' }} />
          <span className={`w-[3px] rounded-full bg-white ${isActive ? 'h-5 wave-bar' : 'h-4'}`} style={{ animationDelay: '150ms' }} />
          <span className={`w-[3px] rounded-full bg-white ${isActive ? 'h-5 wave-bar' : 'h-3'}`} style={{ animationDelay: '300ms' }} />
          <span className={`w-[3px] rounded-full bg-white ${isActive ? 'h-5 wave-bar' : 'h-4.5'}`} style={{ animationDelay: '450ms' }} />
          <span className={`w-[3px] rounded-full bg-white ${isActive ? 'h-5 wave-bar' : 'h-2'}`} style={{ animationDelay: '600ms' }} />
        </div>
      </button>
    </>
  );
}
