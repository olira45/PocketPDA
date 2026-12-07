import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookmarkPlus,
  CheckCircle2,
  ChevronRight,
  Compass,
  HelpCircle,
  KeyRound,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Sparkles,
  Square,
  Volume2,
} from 'lucide-react';
import { lookupWordOfflineAsync, type LexicalEntry } from '../lib/dictionary';
import { stopSpeaking, speakPoemStanzas } from '../lib/voice-service';
import {
  applyChessMove,
  createInitialChessState,
  generateLegalMoves,
  pickWednesdayMoveAsync,
  undoChessTurnPair,
  type ChessColor,
  type ChessDifficulty,
  type ChessGameState,
  type ChessMove,
  type PieceType,
} from '../lib/wednesday-chess';
import {
  caesarCipher,
  HERMETIC_CHAPTERS,
  loadHermeticProgress,
  saveHermeticProgress,
  verifyCipherDecode,
  verifySealAttempt,
  type HermeticProgressState,
} from '../lib/wednesday-hermetic-game';
import { pickNextPoem, POETRY_ANTHOLOGY, type PoemEntry } from '../lib/wednesday-poetry';
import {
  dealWordRack,
  getLetterScore,
  PLAYABLE_RACK_BANKS,
  pickWednesdayRackWord,
  scoreWordOnRack,
  validateRackWordSubmission,
  type WordRackBank,
} from '../lib/wednesday-words';
import {
  ChessKingEmblem,
  PalmFolioEmblem,
  PoetryScrollEmblem,
  WordRackEmblem,
} from './WednesdayGameEmblems';

export type ParlorGameId = 'launcher' | 'chess' | 'words' | 'poetry' | 'palm';

interface WednesdayParlorProps {
  onSaveToNotes: (title: string, body: string) => void;
}

const CHESS_STORAGE_KEY = 'pocket-library-chess-v1';
const WORDS_STORAGE_KEY = 'pocket-library-words-game-v1';
const POETRY_STORAGE_KEY = 'pocket-library-poetry-game-v1';

const PIECE_UNICODE: Record<ChessColor, Record<PieceType, string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

const PIECE_VAL: Record<PieceType, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

interface PersistedChessBundle {
  game: ChessGameState;
  playerColor: ChessColor;
  difficulty: ChessDifficulty;
}

interface PersistedWordState {
  bankId: string;
  rackOrder: number[];
  playerWords: string[];
  wednesdayWords: string[];
  playerScore: number;
  wednesdayScore: number;
  turnCount: number;
  revealedMissed: boolean;
  wednesdayRemark: string;
}

interface PersistedPoetryState {
  poemId: string;
  selectedChoice: number | null;
  turnSolved: boolean;
}

function loadChessBundle(): PersistedChessBundle {
  try {
    const raw = localStorage.getItem(CHESS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedChessBundle;
      if (parsed?.game?.board?.length === 64) return parsed;
    }
  } catch {}
  return {
    game: createInitialChessState(),
    playerColor: 'w',
    difficulty: 'steady',
  };
}

function loadWordState(): PersistedWordState {
  try {
    const raw = localStorage.getItem(WORDS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedWordState;
      if (parsed?.bankId && PLAYABLE_RACK_BANKS.some(b => b.id === parsed.bankId)) {
        return parsed;
      }
    }
  } catch {}
  const first = PLAYABLE_RACK_BANKS[0];
  return {
    bankId: first.id,
    rackOrder: [0, 1, 2, 3, 4, 5, 6],
    playerWords: [],
    wednesdayWords: [],
    playerScore: 0,
    wednesdayScore: 0,
    turnCount: 0,
    revealedMissed: false,
    wednesdayRemark: 'Seven balanced letters are set on the oak tray. Build any 3- to 7-letter English word.',
  };
}

function loadPoetryState(): PersistedPoetryState {
  try {
    const raw = localStorage.getItem(POETRY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedPoetryState;
      if (parsed?.poemId && POETRY_ANTHOLOGY.some(p => p.id === parsed.poemId)) {
        return parsed;
      }
    }
  } catch {}
  return {
    poemId: POETRY_ANTHOLOGY[0].id,
    selectedChoice: null,
    turnSolved: false,
  };
}

export function WednesdayParlor({ onSaveToNotes }: WednesdayParlorProps) {
  const [activeGame, setActiveGame] = useState<ParlorGameId>('launcher');

  // --- Shared mount guard & cleanup ---
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopSpeaking();
    };
  }, []);

  // --- Chess State ---
  const [chessBundle, setChessBundle] = useState<PersistedChessBundle>(loadChessBundle);
  const [selectedSq, setSelectedSq] = useState<number | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<ChessMove[] | null>(null);
  const [wednesdayThinking, setWednesdayThinking] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(CHESS_STORAGE_KEY, JSON.stringify(chessBundle));
    } catch {}
  }, [chessBundle]);

  // --- Word Rack State ---
  const [wordState, setWordState] = useState<PersistedWordState>(loadWordState);
  const [pickedTileIndices, setPickedTileIndices] = useState<number[]>([]);
  const [wordFeedback, setWordFeedback] = useState<string>('');
  const [wordSubmitting, setWordSubmitting] = useState(false);
  const [inspectedEntry, setInspectedEntry] = useState<LexicalEntry | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(WORDS_STORAGE_KEY, JSON.stringify(wordState));
    } catch {}
  }, [wordState]);

  // --- Poetry Parlor State ---
  const [poetryState, setPoetryState] = useState<PersistedPoetryState>(loadPoetryState);
  const [activeStanzaIdx, setActiveStanzaIdx] = useState<number>(-1);
  const [poetrySpeaking, setPoetrySpeaking] = useState(false);
  const [poemSavedToast, setPoemSavedToast] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(POETRY_STORAGE_KEY, JSON.stringify(poetryState));
    } catch {}
  }, [poetryState]);

  // --- Palm Folio State ---
  const [palmState, setPalmState] = useState<HermeticProgressState>(loadHermeticProgress);
  const [cipherInput, setCipherInput] = useState('');
  const [sealInput, setSealInput] = useState('');
  const [palmFeedback, setPalmFeedback] = useState('');
  const [showDecoderHelper, setShowDecoderHelper] = useState(false);
  const [wheelShift, setWheelShift] = useState(3);
  const [hintTier, setHintTier] = useState<0 | 1 | 2>(0);

  // Stop voice cleanly when switching parlor views
  const switchParlorView = useCallback((next: ParlorGameId) => {
    stopSpeaking();
    setPoetrySpeaking(false);
    setActiveStanzaIdx(-1);
    setActiveGame(next);
  }, []);

  // ======================== CHESS HANDLERS ========================
  const wednesdayColor: ChessColor = chessBundle.playerColor === 'w' ? 'b' : 'w';

  const legalMovesForTurn = useMemo(
    () => generateLegalMoves(chessBundle.game),
    [chessBundle.game]
  );

  const selectedDestinations = useMemo(() => {
    if (selectedSq === null) return new Map<number, ChessMove[]>();
    const map = new Map<number, ChessMove[]>();
    for (const m of legalMovesForTurn) {
      if (m.from === selectedSq) {
        const list = map.get(m.to) || [];
        list.push(m);
        map.set(m.to, list);
      }
    }
    return map;
  }, [selectedSq, legalMovesForTurn]);

  const triggerWednesdayChessReply = useCallback(
    async (nextBundle: PersistedChessBundle) => {
      const { game, playerColor, difficulty } = nextBundle;
      const aiColor: ChessColor = playerColor === 'w' ? 'b' : 'w';
      if (
        game.turn !== aiColor ||
        game.status === 'checkmate' ||
        game.status === 'stalemate' ||
        game.status === 'draw'
      ) {
        return;
      }
      setWednesdayThinking(true);
      await new Promise<void>(r => setTimeout(r, 80));
      const aiMove = await pickWednesdayMoveAsync(game, difficulty);
      if (!mountedRef.current) return;
      setWednesdayThinking(false);
      if (!aiMove) return;
      setChessBundle(prev => {
        if (prev.game.turn !== aiColor) return prev;
        return {
          ...prev,
          game: applyChessMove(prev.game, aiMove, true),
        };
      });
    },
    []
  );

  // If user flipped sides onto White while Black's AI needs to open (or mid-turn AI wait)
  useEffect(() => {
    if (
      activeGame === 'chess' &&
      chessBundle.game.turn === wednesdayColor &&
      !wednesdayThinking &&
      chessBundle.game.status !== 'checkmate' &&
      chessBundle.game.status !== 'stalemate' &&
      chessBundle.game.status !== 'draw'
    ) {
      void triggerWednesdayChessReply(chessBundle);
    }
  }, [activeGame, chessBundle, wednesdayColor, wednesdayThinking, triggerWednesdayChessReply]);

  const executePlayerChessMove = (move: ChessMove) => {
    setSelectedSq(null);
    setPendingPromotion(null);
    const updatedGame = applyChessMove(chessBundle.game, move, false);
    const nextBundle: PersistedChessBundle = { ...chessBundle, game: updatedGame };
    setChessBundle(nextBundle);
  };

  const handleSquareTap = (sq: number) => {
    if (wednesdayThinking) return;
    if (chessBundle.game.turn !== chessBundle.playerColor) return;
    if (
      chessBundle.game.status === 'checkmate' ||
      chessBundle.game.status === 'stalemate' ||
      chessBundle.game.status === 'draw'
    ) {
      return;
    }

    if (selectedSq !== null) {
      const movesToSq = selectedDestinations.get(sq);
      if (movesToSq && movesToSq.length > 0) {
        if (movesToSq.length > 1 && movesToSq.some(m => m.promotion)) {
          setPendingPromotion(movesToSq);
          return;
        }
        executePlayerChessMove(movesToSq[0]);
        return;
      }
    }

    const piece = chessBundle.game.board[sq];
    if (piece && piece.color === chessBundle.playerColor) {
      setSelectedSq(prev => (prev === sq ? null : sq));
    } else {
      setSelectedSq(null);
    }
  };

  const handleChessUndo = () => {
    if (wednesdayThinking) return;
    setSelectedSq(null);
    setPendingPromotion(null);
    setChessBundle(prev => ({
      ...prev,
      game: undoChessTurnPair(prev.game, prev.game.turn === prev.playerColor ? 2 : 1),
    }));
  };

  const handleChessFlip = () => {
    if (wednesdayThinking) return;
    setSelectedSq(null);
    setPendingPromotion(null);
    setChessBundle(prev => ({
      ...prev,
      playerColor: prev.playerColor === 'w' ? 'b' : 'w',
    }));
  };

  const handleChessNewGame = () => {
    if (wednesdayThinking) return;
    setSelectedSq(null);
    setPendingPromotion(null);
    setChessBundle(prev => ({
      ...prev,
      game: createInitialChessState(),
    }));
  };

  const chessBoardRows = useMemo(() => {
    const ranks = chessBundle.playerColor === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
    const files = chessBundle.playerColor === 'w' ? [0, 1, 2, 3, 4, 5, 6, 7] : [7, 6, 5, 4, 3, 2, 1, 0];
    return ranks.map(r => files.map(f => r * 8 + f));
  }, [chessBundle.playerColor]);

  const materialBalance = useMemo(() => {
    const wCap = chessBundle.game.capturedByWhite.reduce((s, p) => s + PIECE_VAL[p], 0);
    const bCap = chessBundle.game.capturedByBlack.reduce((s, p) => s + PIECE_VAL[p], 0);
    return wCap - bCap;
  }, [chessBundle.game.capturedByWhite, chessBundle.game.capturedByBlack]);

  // ======================== WORD RACK HANDLERS ========================
  const activeBank: WordRackBank = useMemo(
    () => PLAYABLE_RACK_BANKS.find(b => b.id === wordState.bankId) || PLAYABLE_RACK_BANKS[0],
    [wordState.bankId]
  );

  const assembledWord = useMemo(
    () => pickedTileIndices.map(idx => activeBank.letters[idx]).join(''),
    [pickedTileIndices, activeBank]
  );

  const allFoundWords = useMemo(
    () => new Set([...wordState.playerWords, ...wordState.wednesdayWords].map(w => w.toUpperCase())),
    [wordState.playerWords, wordState.wednesdayWords]
  );

  const handleToggleTile = (letterIdx: number) => {
    setWordFeedback('');
    setPickedTileIndices(prev =>
      prev.includes(letterIdx) ? prev.filter(i => i !== letterIdx) : [...prev, letterIdx]
    );
  };

  const handleShuffleRack = () => {
    setWordState(prev => {
      const next = [...prev.rackOrder];
      for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [next[i], next[j]] = [next[j], next[i]];
      }
      return { ...prev, rackOrder: next };
    });
  };

  const handleSubmitWord = async () => {
    if (wordSubmitting) return;
    const candidate = assembledWord.trim().toUpperCase();
    if (!candidate) return;
    if (allFoundWords.has(candidate)) {
      setWordFeedback(`"${candidate}" is already on the table.`);
      return;
    }
    setWordSubmitting(true);
    const res = await validateRackWordSubmission(candidate, activeBank);
    if (!mountedRef.current) return;
    setWordSubmitting(false);

    if (!res.valid) {
      setWordFeedback(res.reason || 'Try another English combination from the rack.');
      return;
    }

    setPickedTileIndices([]);
    setWordFeedback(`Accepted ${res.word} for +${res.points} pts.`);
    setWordState(prev => ({
      ...prev,
      playerWords: [res.word, ...prev.playerWords],
      playerScore: prev.playerScore + res.points,
      turnCount: prev.turnCount + 1,
      wednesdayRemark:
        res.word.length >= 6
          ? `Sharp seven-letter eye on ${res.word} (+${res.points}).`
          : `${res.word} earns ${res.points} points cleanly.`,
    }));
  };

  const handleWednesdayRackPlay = () => {
    const used = [...wordState.playerWords, ...wordState.wednesdayWords];
    const aiPick = pickWednesdayRackWord(activeBank, used, wordState.turnCount);
    if (!aiPick) {
      setWordFeedback('Every curated word on this rack has already been claimed.');
      return;
    }
    setWordFeedback('');
    setWordState(prev => ({
      ...prev,
      wednesdayWords: [aiPick.word, ...prev.wednesdayWords],
      wednesdayScore: prev.wednesdayScore + aiPick.points,
      turnCount: prev.turnCount + 1,
      wednesdayRemark: aiPick.remark,
    }));
  };

  const handleNewWordRack = () => {
    const nextBank = dealWordRack(activeBank.id);
    setPickedTileIndices([]);
    setWordFeedback('');
    setInspectedEntry(null);
    setWordState({
      bankId: nextBank.id,
      rackOrder: [0, 1, 2, 3, 4, 5, 6],
      playerWords: [],
      wednesdayWords: [],
      playerScore: 0,
      wednesdayScore: 0,
      turnCount: 0,
      revealedMissed: false,
      wednesdayRemark: `Fresh 7-letter rack dealt (${nextBank.playableWords.length} verified parlor words hidden).`,
    });
  };

  const handleInspectFoundWord = async (word: string) => {
    const entry = await lookupWordOfflineAsync(word.toLowerCase(), 'en');
    if (mountedRef.current) setInspectedEntry(entry);
  };

  const missedRackWords = useMemo(() => {
    if (!wordState.revealedMissed) return [];
    return activeBank.playableWords.filter(w => !allFoundWords.has(w.toUpperCase()));
  }, [wordState.revealedMissed, activeBank, allFoundWords]);

  // ======================== POETRY HANDLERS ========================
  const activePoem: PoemEntry = useMemo(
    () => POETRY_ANTHOLOGY.find(p => p.id === poetryState.poemId) || POETRY_ANTHOLOGY[0],
    [poetryState.poemId]
  );

  const handleRecitePoem = async () => {
    setPoetrySpeaking(true);
    setActiveStanzaIdx(0);
    await speakPoemStanzas(`${activePoem.title}, by ${activePoem.author}.`, activePoem.stanzas, {
      lang: 'en',
      rate: 0.92,
      onStanzaChange: idx => {
        if (mountedRef.current) setActiveStanzaIdx(idx);
      },
      onDone: () => {
        if (mountedRef.current) {
          setPoetrySpeaking(false);
          setActiveStanzaIdx(-1);
        }
      },
    });
  };

  const handleStopPoem = () => {
    stopSpeaking();
    setPoetrySpeaking(false);
    setActiveStanzaIdx(-1);
  };

  const handleNextPoem = () => {
    handleStopPoem();
    const next = pickNextPoem(activePoem.id);
    setPoemSavedToast(false);
    setPoetryState({
      poemId: next.id,
      selectedChoice: null,
      turnSolved: false,
    });
  };

  const handleSavePoemToNotes = () => {
    const body = [
      `${activePoem.title} — ${activePoem.author} (${activePoem.year})`,
      '',
      ...activePoem.stanzas,
      '',
      `Wednesday's Note: ${activePoem.wednesdayCommentary}`,
    ].join('\n');
    onSaveToNotes(`Poem: ${activePoem.title}`, body);
    setPoemSavedToast(true);
    setTimeout(() => {
      if (mountedRef.current) setPoemSavedToast(false);
    }, 2200);
  };

  // ======================== PALM FOLIO HANDLERS ========================
  const activeChapter = useMemo(
    () => HERMETIC_CHAPTERS.find(c => c.number === palmState.activeChapter) || HERMETIC_CHAPTERS[0],
    [palmState.activeChapter]
  );

  const solvedSealsCount = useMemo(
    () => Object.keys(palmState.sealKeysUnlocked).length,
    [palmState.sealKeysUnlocked]
  );

  const isChapterCipherDecoded = Boolean(palmState.cipherSolvedByChapter[activeChapter.number]);
  const isChapterSealUnlocked = Boolean(palmState.sealKeysUnlocked[activeChapter.number]);

  const handleSelectPalmChapter = (num: number) => {
    if (num > palmState.unlockedUpTo) return;
    setCipherInput('');
    setSealInput('');
    setPalmFeedback('');
    setHintTier(0);
    const updated: HermeticProgressState = { ...palmState, activeChapter: num };
    setPalmState(updated);
    saveHermeticProgress(updated);
  };

  const handleDecodeMarginCipher = () => {
    if (!cipherInput.trim()) return;
    if (verifyCipherDecode(activeChapter, cipherInput)) {
      const next: HermeticProgressState = {
        ...palmState,
        cipherSolvedByChapter: {
          ...palmState.cipherSolvedByChapter,
          [activeChapter.number]: true,
        },
      };
      setPalmState(next);
      saveHermeticProgress(next);
      setPalmFeedback(`Decoded cleanly: "${activeChapter.decodedCipherWord}". Now forge Seal #${activeChapter.number}.`);
    } else {
      setPalmFeedback('Not quite matching the classical cipher yet. Check the Brass Decoder Wheel or step a hint.');
    }
  };

  const handleForgeSeal = () => {
    if (!sealInput.trim()) return;
    const res = verifySealAttempt(palmState, activeChapter.number, sealInput);
    if (res.unlocked) {
      setPalmState(res.nextState);
      setCipherInput('');
      setSealInput('');
      setHintTier(0);
      setPalmFeedback(
        activeChapter.number === 7
          ? `Seal #7 (${res.matchedKey}) complete—all seven Hermetic observations stand anchored under God.`
          : `Seal #${activeChapter.number} forged (${res.matchedKey}). Chapter ${activeChapter.number + 1} is open.`
      );
    } else {
      setPalmFeedback('That word does not lock the brass catch. Look closely at the Latin axis and paradox clue.');
    }
  };

  const handleResetPalmTrail = () => {
    const fresh: HermeticProgressState = {
      unlockedUpTo: 1,
      activeChapter: 1,
      cipherSolvedByChapter: {},
      sealKeysUnlocked: {},
    };
    setPalmState(fresh);
    saveHermeticProgress(fresh);
    setCipherInput('');
    setSealInput('');
    setPalmFeedback('');
    setHintTier(0);
  };

  // ======================== LAUNCHER GRID (2x2) ========================
  if (activeGame === 'launcher') {
    const chessInProgress = chessBundle.game.moveHistorySan.length > 0;
    const wordsInProgress = wordState.playerWords.length > 0 || wordState.wednesdayWords.length > 0;

    return (
      <div className="space-y-4">
        <div className="rounded-xl border border-[#45695a]/25 bg-[#45695a]/10 px-3.5 py-3 text-xs leading-relaxed">
          <div className="flex items-center gap-2 font-bold text-[#263e37]">
            <Sparkles size={14} className="text-[#45695a]" />
            Wednesday’s Offline Thinking Parlor
          </div>
          <p className="mt-1 opacity-85">
            Four quiet desk diversions—chess at your own pace, balanced seven-letter word racks, stanza-by-stanza poetry, and a classical cipher folio. Every move saves locally when you switch tabs.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {/* Card 1: Chess */}
          <button
            type="button"
            onClick={() => switchParlorView('chess')}
            className="group flex flex-col justify-between rounded-2xl border border-[#45695a]/25 bg-[#f7f3e8] p-4 text-left shadow-sm transition hover:border-[#45695a] hover:bg-[#efe9d8]"
          >
            <div className="flex items-start justify-between gap-2">
              <ChessKingEmblem className="h-14 w-14 shrink-0" />
              <span className="rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[10px] font-bold text-[#263e37]">
                {chessInProgress ? `Move ${chessBundle.game.fullmove}` : 'Ready'}
              </span>
            </div>
            <div className="mt-2">
              <div className="text-sm font-bold text-[#263e37]">Chess vs. Wednesday</div>
              <p className="mt-0.5 text-xs text-[#45504a]">
                Full legal chess with Steady Brother or Sharp Tactician depth and turn-pair undo.
              </p>
            </div>
            <div className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-[#45695a]">
              Open Board <ChevronRight size={13} />
            </div>
          </button>

          {/* Card 2: Word Rack */}
          <button
            type="button"
            onClick={() => switchParlorView('words')}
            className="group flex flex-col justify-between rounded-2xl border border-[#8c6d46]/30 bg-[#f7f3e8] p-4 text-left shadow-sm transition hover:border-[#8c6d46] hover:bg-[#efe9d8]"
          >
            <div className="flex items-start justify-between gap-2">
              <WordRackEmblem className="h-14 w-24 shrink-0" />
              <span className="rounded-full bg-[#8c6d46]/15 px-2 py-0.5 text-[10px] font-bold text-[#614726]">
                {wordsInProgress ? `${wordState.playerScore} pts` : '7 Tiles'}
              </span>
            </div>
            <div className="mt-2">
              <div className="text-sm font-bold text-[#263e37]">7-Letter Word Rack</div>
              <p className="mt-0.5 text-xs text-[#45504a]">
                Balanced wooden letter tiles verified against the offline dictionary with tap definitions.
              </p>
            </div>
            <div className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-[#7a5837]">
              Draw Tiles <ChevronRight size={13} />
            </div>
          </button>

          {/* Card 3: Poetry Parlor */}
          <button
            type="button"
            onClick={() => switchParlorView('poetry')}
            className="group flex flex-col justify-between rounded-2xl border border-[#45695a]/25 bg-[#f7f3e8] p-4 text-left shadow-sm transition hover:border-[#45695a] hover:bg-[#efe9d8]"
          >
            <div className="flex items-start justify-between gap-2">
              <PoetryScrollEmblem className="h-14 w-14 shrink-0" />
              <span className="rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[10px] font-bold text-[#263e37]">
                24 Classics
              </span>
            </div>
            <div className="mt-2">
              <div className="text-sm font-bold text-[#263e37]">Poetry Parlor</div>
              <p className="mt-0.5 text-xs text-[#45504a]">
                Stanza-by-stanza spoken recitation by Wednesday plus classic “Spot the Turn” rounds.
              </p>
            </div>
            <div className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-[#45695a]">
              Enter Parlor <ChevronRight size={13} />
            </div>
          </button>

          {/* Card 4: The Palm Folio */}
          <button
            type="button"
            onClick={() => switchParlorView('palm')}
            className="group flex flex-col justify-between rounded-2xl border border-[#8c6d46]/30 bg-[#f7f3e8] p-4 text-left shadow-sm transition hover:border-[#8c6d46] hover:bg-[#efe9d8]"
          >
            <div className="flex items-start justify-between gap-2">
              <PalmFolioEmblem className="h-14 w-14 shrink-0" />
              <span className="rounded-full bg-[#b88635]/20 px-2 py-0.5 text-[10px] font-bold text-[#614726]">
                {solvedSealsCount}/7 Seals
              </span>
            </div>
            <div className="mt-2">
              <div className="text-sm font-bold text-[#263e37]">The Palm Folio</div>
              <p className="mt-0.5 text-xs text-[#45504a]">
                Seven sequential classical ciphers pairing Caesar, Atbash, and A1Z26 with grounded philosophy.
              </p>
            </div>
            <div className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-[#7a5837]">
              Open Folio <ChevronRight size={13} />
            </div>
          </button>
        </div>
      </div>
    );
  }

  // ======================== SHARED BACK BAR ========================
  const renderBackHeader = (title: string, subtitle: string) => (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-current/15 pb-2.5">
      <button
        type="button"
        onClick={() => switchParlorView('launcher')}
        className="inline-flex items-center gap-1.5 rounded-full border border-current/20 px-3 py-1 text-xs font-semibold hover:bg-black/5"
      >
        <ArrowLeft size={13} /> Back to Game Parlor
      </button>
      <div className="text-right">
        <div className="text-xs font-bold">{title}</div>
        <div className="text-[11px] opacity-70">{subtitle}</div>
      </div>
    </div>
  );

  // ======================== VIEW 1: CHESS ========================
  if (activeGame === 'chess') {
    const g = chessBundle.game;
    const isGameOver = g.status === 'checkmate' || g.status === 'stalemate' || g.status === 'draw';

    return (
      <div className="space-y-3">
        {renderBackHeader(
          'Chess vs. Wednesday',
          chessBundle.playerColor === 'w' ? 'Playing White' : 'Playing Black'
        )}

        {/* Difficulty & Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="inline-flex rounded-full border border-current/20 p-0.5">
            <button
              type="button"
              disabled={wednesdayThinking}
              onClick={() => setChessBundle(p => ({ ...p, difficulty: 'steady' }))}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                chessBundle.difficulty === 'steady' ? 'bg-[#45695a] text-white' : 'opacity-75'
              }`}
            >
              Steady Brother
            </button>
            <button
              type="button"
              disabled={wednesdayThinking}
              onClick={() => setChessBundle(p => ({ ...p, difficulty: 'tactician' }))}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                chessBundle.difficulty === 'tactician' ? 'bg-[#45695a] text-white' : 'opacity-75'
              }`}
            >
              Sharp Tactician
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleChessUndo}
              disabled={wednesdayThinking || g.historyStack.length === 0}
              className="inline-flex items-center gap-1 rounded-lg border border-current/20 px-2.5 py-1 text-[11px] font-semibold disabled:opacity-40"
            >
              <RotateCcw size={12} /> Undo Turn
            </button>
            <button
              type="button"
              onClick={handleChessFlip}
              disabled={wednesdayThinking}
              className="rounded-lg border border-current/20 px-2.5 py-1 text-[11px] font-semibold"
            >
              Flip Sides
            </button>
            <button
              type="button"
              onClick={handleChessNewGame}
              disabled={wednesdayThinking}
              className="rounded-lg bg-[#45695a] px-2.5 py-1 text-[11px] font-semibold text-white"
            >
              New Game
            </button>
          </div>
        </div>

        {/* Status Banner */}
        <div className="rounded-xl border border-[#45695a]/25 bg-[#45695a]/10 px-3 py-2 text-xs">
          {wednesdayThinking ? (
            <span className="font-semibold text-[#263e37]">Wednesday is studying the board…</span>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-[#263e37]">{g.wednesdayRemark}</span>
              <span className="text-[11px] font-bold uppercase tracking-wide opacity-75">
                {isGameOver
                  ? g.status
                  : g.status === 'check'
                    ? `${g.turn === 'w' ? 'White' : 'Black'} in Check`
                    : g.turn === chessBundle.playerColor
                      ? 'Your Move'
                      : 'Wednesday’s Turn'}
              </span>
            </div>
          )}
        </div>

        {/* Captured Material Trays */}
        <div className="flex items-center justify-between rounded-lg border border-current/15 bg-black/5 px-3 py-1.5 text-xs">
          <div className="flex items-center gap-1 truncate">
            <span className="text-[10px] font-bold uppercase opacity-65">White captures:</span>
            <span className="text-sm tracking-tight">
              {g.capturedByWhite.map((p, i) => (
                <span key={i}>{PIECE_UNICODE.b[p]}</span>
              ))}
            </span>
          </div>
          <span className="px-2 text-[11px] font-bold">
            {materialBalance === 0
              ? 'Even'
              : materialBalance > 0
                ? `+${materialBalance} W`
                : `+${Math.abs(materialBalance)} B`}
          </span>
          <div className="flex items-center gap-1 truncate">
            <span className="text-[10px] font-bold uppercase opacity-65">Black captures:</span>
            <span className="text-sm tracking-tight">
              {g.capturedByBlack.map((p, i) => (
                <span key={i}>{PIECE_UNICODE.w[p]}</span>
              ))}
            </span>
          </div>
        </div>

        {/* 8x8 Chessboard */}
        <div className="mx-auto w-full max-w-[360px] overflow-hidden rounded-xl border-2 border-[#263e37] shadow-md">
          <div className="grid grid-cols-8">
            {chessBoardRows.flat().map(sq => {
              const rank = Math.floor(sq / 8);
              const file = sq % 8;
              const isLight = (rank + file) % 2 === 0;
              const piece = g.board[sq];
              const isSelected = selectedSq === sq;
              const isLast = g.lastMove && (g.lastMove.from === sq || g.lastMove.to === sq);
              const legalDest = selectedDestinations.get(sq);
              const isInCheckSq =
                g.status === 'check' && piece?.type === 'k' && piece.color === g.turn;

              let bgClass = isLight ? 'bg-[#f4ecd8]' : 'bg-[#6e8c7d]';
              if (isLast) bgClass = isLight ? 'bg-[#e6da9c]' : 'bg-[#7d9c6c]';
              if (isSelected) bgClass = 'bg-[#d8b75c]';
              if (isInCheckSq) bgClass = 'bg-[#d96b5b]';

              return (
                <button
                  key={sq}
                  type="button"
                  onClick={() => handleSquareTap(sq)}
                  aria-label={`Square ${'abcdefgh'[file]}${8 - rank}`}
                  className={`relative flex aspect-square items-center justify-center select-none ${bgClass} transition-colors`}
                >
                  {piece && (
                    <span
                      className={`text-2xl leading-none sm:text-[28px] ${
                        piece.color === 'w'
                          ? 'text-[#ffffff] [text-shadow:0_1px_2px_rgba(24,38,33,0.9)]'
                          : 'text-[#1c2623]'
                      }`}
                    >
                      {PIECE_UNICODE[piece.color][piece.type]}
                    </span>
                  )}
                  {legalDest && !piece && (
                    <span className="h-3 w-3 rounded-full bg-[#263e37]/50" />
                  )}
                  {legalDest && piece && (
                    <span className="pointer-events-none absolute inset-1 rounded-full border-2 border-[#263e37]/75" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Promotion Modal Bar */}
        {pendingPromotion && (
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl border border-[#8c6d46] bg-[#f7eed7] p-2.5 text-xs">
            <span className="font-bold text-[#263e37]">Promote pawn to:</span>
            {pendingPromotion.map(m => (
              <button
                key={m.promotion}
                type="button"
                onClick={() => executePlayerChessMove(m)}
                className="rounded-lg bg-[#45695a] px-3 py-1.5 text-base font-bold text-white"
              >
                {PIECE_UNICODE[chessBundle.playerColor][m.promotion || 'q']} {m.promotion?.toUpperCase()}
              </button>
            ))}
          </div>
        )}

        {/* Algebraic Move Strip */}
        {g.moveHistorySan.length > 0 && (
          <div className="max-h-24 overflow-y-auto rounded-lg border border-current/15 bg-black/5 p-2 font-mono text-[11px]">
            {Array.from({ length: Math.ceil(g.moveHistorySan.length / 2) }).map((_, i) => (
              <span key={i} className="mr-2 inline-block">
                <strong className="opacity-65">{i + 1}.</strong> {g.moveHistorySan[i * 2]}{' '}
                {g.moveHistorySan[i * 2 + 1] || ''}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ======================== VIEW 2: 7-LETTER WORD RACK ========================
  if (activeGame === 'words') {
    return (
      <div className="space-y-3">
        {renderBackHeader('7-Letter Word Rack', `${activeBank.playableWords.length} verified words on rack`)}

        {/* Scoreboards */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-xl border border-[#45695a]/25 bg-[#45695a]/10 p-2.5 text-center">
            <div className="text-[10px] font-bold uppercase opacity-70">Your Score</div>
            <div className="text-lg font-extrabold text-[#263e37]">{wordState.playerScore}</div>
            <div className="text-[10px] opacity-75">{wordState.playerWords.length} words</div>
          </div>
          <div className="rounded-xl border border-[#8c6d46]/30 bg-[#8c6d46]/10 p-2.5 text-center">
            <div className="text-[10px] font-bold uppercase opacity-70">Wednesday</div>
            <div className="text-lg font-extrabold text-[#614726]">{wordState.wednesdayScore}</div>
            <div className="text-[10px] opacity-75">{wordState.wednesdayWords.length} words</div>
          </div>
        </div>

        <div className="rounded-xl border border-current/15 bg-black/5 px-3 py-2 text-xs">
          {wordState.wednesdayRemark}
        </div>

        {/* Assembled Staging Box */}
        <div className="flex min-h-[48px] flex-wrap items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-[#8c6d46]/45 bg-[#f7eed7]/60 px-3 py-2">
          {pickedTileIndices.length === 0 ? (
            <span className="text-xs opacity-60">Tap letter tiles below to spell a word…</span>
          ) : (
            pickedTileIndices.map(idx => (
              <button
                key={idx}
                type="button"
                onClick={() => handleToggleTile(idx)}
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#8c6d46] bg-[#fffaf0] text-sm font-extrabold text-[#263e37] shadow-sm"
              >
                {activeBank.letters[idx]}
                <span className="absolute bottom-0.5 right-1 text-[8px] opacity-65">
                  {getLetterScore(activeBank.letters[idx])}
                </span>
              </button>
            ))
          )}
        </div>

        {/* Interactive 7-Tile Wooden Rack */}
        <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-[#7a5837]/40 bg-[#7a5837]/15 p-3">
          {wordState.rackOrder.map(letterIdx => {
            const ch = activeBank.letters[letterIdx];
            const used = pickedTileIndices.includes(letterIdx);
            return (
              <button
                key={letterIdx}
                type="button"
                disabled={used}
                onClick={() => handleToggleTile(letterIdx)}
                className={`relative flex h-12 w-11 items-center justify-center rounded-xl border text-lg font-extrabold shadow transition ${
                  used
                    ? 'border-current/10 bg-black/5 opacity-30'
                    : 'border-[#8c6d46] bg-[#f7eed7] text-[#263e37] hover:-translate-y-0.5'
                }`}
              >
                {ch}
                <span className="absolute bottom-1 right-1.5 text-[9px] font-bold text-[#7a5837]">
                  {getLetterScore(ch)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
          <button
            type="button"
            onClick={handleShuffleRack}
            className="inline-flex items-center gap-1 rounded-lg border border-current/20 px-2.5 py-1.5 font-semibold"
          >
            <Shuffle size={12} /> Shuffle
          </button>
          <button
            type="button"
            onClick={() => {
              setPickedTileIndices([]);
              setWordFeedback('');
            }}
            className="rounded-lg border border-current/20 px-2.5 py-1.5 font-semibold"
          >
            Clear
          </button>
          <button
            type="button"
            disabled={pickedTileIndices.length < 3 || wordSubmitting}
            onClick={() => void handleSubmitWord()}
            className="rounded-lg bg-[#45695a] px-3.5 py-1.5 font-bold text-white disabled:opacity-45"
          >
            {wordSubmitting ? 'Checking…' : `Submit Word (${scoreWordOnRack(assembledWord)} pts)`}
          </button>
          <button
            type="button"
            onClick={handleWednesdayRackPlay}
            className="rounded-lg border border-[#45695a]/40 bg-[#45695a]/10 px-2.5 py-1.5 font-semibold text-[#263e37]"
          >
            Let Wednesday Play a Word
          </button>
        </div>

        {wordFeedback && (
          <div className="rounded-lg border border-[#8c6d46]/35 bg-[#8c6d46]/10 px-3 py-1.5 text-center text-xs font-medium">
            {wordFeedback}
          </div>
        )}

        {/* Found Words List (Tap for Dictionary Lookup) */}
        {(wordState.playerWords.length > 0 || wordState.wednesdayWords.length > 0) && (
          <div className="space-y-1.5 rounded-xl border border-current/15 p-2.5 text-xs">
            <div className="text-[11px] font-bold opacity-75">
              Claimed Words (tap any word to read its offline definition)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {wordState.playerWords.map(w => (
                <button
                  key={`p-${w}`}
                  type="button"
                  onClick={() => void handleInspectFoundWord(w)}
                  className="rounded-full bg-[#45695a] px-2.5 py-0.5 text-[11px] font-semibold text-white"
                >
                  {w} (+{scoreWordOnRack(w)})
                </button>
              ))}
              {wordState.wednesdayWords.map(w => (
                <button
                  key={`w-${w}`}
                  type="button"
                  onClick={() => void handleInspectFoundWord(w)}
                  className="rounded-full bg-[#8c6d46] px-2.5 py-0.5 text-[11px] font-semibold text-white"
                >
                  {w} • W (+{scoreWordOnRack(w)})
                </button>
              ))}
            </div>
          </div>
        )}

        {inspectedEntry && (
          <div className="rounded-xl border border-[#45695a]/30 bg-[#f7eed7]/70 p-3 text-xs">
            <div className="flex items-center justify-between">
              <strong className="text-sm uppercase text-[#263e37]">{inspectedEntry.word}</strong>
              <span className="text-[10px] opacity-70">{inspectedEntry.meanings[0]?.partOfSpeech || 'lexicon'}</span>
            </div>
            <p className="mt-1 opacity-90">
              {inspectedEntry.meanings[0]?.definitions[0]?.definition || 'Offline vocabulary entry.'}
            </p>
          </div>
        )}

        {/* Finish / New Rack Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          <button
            type="button"
            onClick={() => setWordState(p => ({ ...p, revealedMissed: true }))}
            className="rounded-lg border border-current/20 px-2.5 py-1.5 font-semibold"
          >
            Finish Rack &amp; Reveal Missed Words
          </button>
          <button
            type="button"
            onClick={handleNewWordRack}
            className="inline-flex items-center gap-1 rounded-lg bg-[#8c6d46] px-3 py-1.5 font-semibold text-white"
          >
            <RefreshCw size={12} /> New 7-Letter Rack
          </button>
        </div>

        {wordState.revealedMissed && (
          <div className="rounded-xl border border-current/15 bg-black/5 p-2.5 text-xs">
            <div className="font-bold">
              Curated Bonus Words Missed ({missedRackWords.length}) — 7-letter target: {activeBank.stretchWord}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {missedRackWords.length === 0 ? (
                <span className="opacity-75">Every curated word on this rack was discovered.</span>
              ) : (
                missedRackWords.map(w => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => void handleInspectFoundWord(w)}
                    className="rounded-full border border-current/20 px-2 py-0.5 text-[11px] font-medium hover:bg-black/5"
                  >
                    {w}
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ======================== VIEW 3: POETRY PARLOR ========================
  if (activeGame === 'poetry') {
    return (
      <div className="space-y-3">
        {renderBackHeader('Poetry Parlor', `${activePoem.author} • ${activePoem.year}`)}

        {/* Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {!poetrySpeaking ? (
              <button
                type="button"
                onClick={() => void handleRecitePoem()}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-3 py-1.5 font-semibold text-white"
              >
                <Volume2 size={13} /> Listen (Wednesday’s Voice)
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStopPoem}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#9e3f32] px-3 py-1.5 font-semibold text-white"
              >
                <Square size={11} /> Stop Voice
              </button>
            )}
            <button
              type="button"
              onClick={handleSavePoemToNotes}
              className="inline-flex items-center gap-1 rounded-full border border-current/25 px-3 py-1.5 font-semibold"
            >
              <BookmarkPlus size={13} /> {poemSavedToast ? 'Saved to Notes' : '+ Save Poem to Notes'}
            </button>
          </div>
          <button
            type="button"
            onClick={handleNextPoem}
            className="inline-flex items-center gap-1 rounded-full border border-[#45695a]/40 bg-[#45695a]/10 px-3 py-1.5 font-semibold text-[#263e37]"
          >
            <RefreshCw size={12} /> Next Poem
          </button>
        </div>

        {/* Poem Scroll Card */}
        <div className="rounded-2xl border border-[#8c6d46]/30 bg-[#f9f4e7] p-4 shadow-sm">
          <h4 className="font-serif text-base font-bold text-[#263e37]">{activePoem.title}</h4>
          <div className="mb-3 text-xs font-medium text-[#7a5837]">
            {activePoem.author} ({activePoem.year})
          </div>
          <div className="space-y-3 font-serif text-[13.5px] leading-relaxed text-[#222825]">
            {activePoem.stanzas.map((stanza, idx) => (
              <p
                key={idx}
                className={`whitespace-pre-line rounded-lg px-2.5 py-1.5 transition-colors ${
                  activeStanzaIdx === idx + 1 ? 'bg-[#45695a]/15 ring-1 ring-[#45695a]/35' : ''
                }`}
              >
                {stanza}
              </p>
            ))}
          </div>
        </div>

        {/* Interactive Spot the Turn Round */}
        <div className="space-y-2 rounded-2xl border border-[#45695a]/25 bg-[#45695a]/10 p-3.5 text-xs">
          <div className="font-bold text-[#263e37]">Literature Round: Spot the Turn</div>
          <p className="font-medium opacity-90">{activePoem.turnQuestion}</p>
          <div className="space-y-1.5">
            {activePoem.choices.map((choice, idx) => {
              const isSelected = poetryState.selectedChoice === idx;
              const isCorrect = idx === activePoem.correctIndex;
              let btnStyle = 'border-current/20 bg-white/75 hover:bg-white';
              if (poetryState.selectedChoice !== null) {
                if (isCorrect) btnStyle = 'border-[#45695a] bg-[#45695a] text-white';
                else if (isSelected) btnStyle = 'border-[#9e3f32] bg-[#9e3f32]/15 text-[#7a291f]';
              }
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() =>
                    setPoetryState(prev => ({
                      ...prev,
                      selectedChoice: idx,
                      turnSolved: idx === activePoem.correctIndex || prev.turnSolved,
                    }))
                  }
                  className={`flex w-full items-start gap-2 rounded-xl border px-3 py-2 text-left transition ${btnStyle}`}
                >
                  <span className="font-bold">{String.fromCharCode(65 + idx)}.</span>
                  <span>{choice}</span>
                </button>
              );
            })}
          </div>

          {poetryState.selectedChoice !== null && (
            <div className="mt-2 rounded-xl border border-[#45695a]/30 bg-white/80 p-2.5 leading-relaxed text-[#263e37]">
              <strong>Wednesday’s Reflection:</strong> {activePoem.wednesdayCommentary}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ======================== VIEW 4: THE PALM FOLIO ========================
  const decoderSampleInput = 'HELLO';
  const decoderSampleOut = caesarCipher(decoderSampleInput, wheelShift);

  return (
    <div className="space-y-3">
      {renderBackHeader('The Palm Folio', `${solvedSealsCount} / 7 Seals Forged`)}

      {/* 7-Seal Sequential Track */}
      <div className="grid grid-cols-7 gap-1">
        {HERMETIC_CHAPTERS.map(ch => {
          const unlocked = ch.number <= palmState.unlockedUpTo;
          const sealed = Boolean(palmState.sealKeysUnlocked[ch.number]);
          const isCurrent = ch.number === activeChapter.number;
          return (
            <button
              key={ch.number}
              type="button"
              disabled={!unlocked}
              onClick={() => handleSelectPalmChapter(ch.number)}
              className={`flex flex-col items-center justify-center rounded-xl border py-1.5 text-[11px] font-bold transition ${
                isCurrent
                  ? 'border-[#b88635] bg-[#b88635] text-white'
                  : sealed
                    ? 'border-[#45695a]/50 bg-[#45695a]/15 text-[#263e37]'
                    : unlocked
                      ? 'border-current/25 bg-black/5'
                      : 'border-current/10 opacity-35'
              }`}
            >
              <span>{sealed ? '✓' : ch.number}</span>
            </button>
          );
        })}
      </div>

      {/* Chapter Card */}
      <div className="space-y-2.5 rounded-2xl border border-[#8c6d46]/35 bg-[#f7f1e1] p-3.5 text-xs">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-sm font-bold text-[#263e37]">{activeChapter.principle}</div>
            <div className="font-serif italic text-[#7a5837]">{activeChapter.latinAxis}</div>
          </div>
          <span className="rounded-full bg-[#b88635]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#614726]">
            {activeChapter.cipherLabel}
          </span>
        </div>

        <p className="rounded-xl border border-[#8c6d46]/25 bg-white/70 px-3 py-2 italic leading-relaxed text-[#3c3428]">
          “{activeChapter.journalWhisper}”
        </p>

        {/* Step 1: Margin Cipher Box */}
        <div className="space-y-1.5 rounded-xl border border-current/15 bg-white/75 p-2.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#263e37]">Step 1 — Decode Margin Cipher</span>
            {isChapterCipherDecoded && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#45695a]">
                <CheckCircle2 size={12} /> {activeChapter.decodedCipherWord}
              </span>
            )}
          </div>
          <div className="rounded-lg bg-[#263e37] px-3 py-2 font-mono text-sm font-bold tracking-wider text-[#f7eed7]">
            {activeChapter.ciphertext}
          </div>

          {!isChapterCipherDecoded && (
            <div className="flex gap-1.5 pt-1">
              <input
                type="text"
                value={cipherInput}
                onChange={e => setCipherInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') handleDecodeMarginCipher();
                }}
                placeholder="Type decoded phrase or final key word…"
                className="min-w-0 flex-1 rounded-lg border border-current/25 bg-white px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={handleDecodeMarginCipher}
                className="rounded-lg bg-[#45695a] px-3 py-1.5 font-semibold text-white"
              >
                Decode
              </button>
            </div>
          )}
        </div>

        {/* Collapsible Brass Decoder Wheel Helper */}
        <div className="rounded-xl border border-[#8c6d46]/30 bg-white/65 p-2.5">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowDecoderHelper(v => !v)}
              className="inline-flex items-center gap-1.5 font-bold text-[#614726]"
            >
              <Compass size={13} /> Brass Cipher Key &amp; Decoder Helper
            </button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setHintTier(t => (t < 2 ? ((t + 1) as 0 | 1 | 2) : 0))}
                className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2 py-0.5 text-[10px] font-semibold"
              >
                <HelpCircle size={11} /> Hint ({hintTier}/2)
              </button>
            </div>
          </div>

          {hintTier > 0 && (
            <div className="mt-2 space-y-1 rounded-lg bg-[#8c6d46]/10 p-2 text-[11px]">
              {hintTier >= 1 && <div><strong>Hint 1:</strong> {activeChapter.hints[0]}</div>}
              {hintTier >= 2 && <div><strong>Hint 2:</strong> {activeChapter.hints[1]}</div>}
            </div>
          )}

          {showDecoderHelper && (
            <div className="mt-2.5 space-y-2 border-t border-current/10 pt-2 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">Caesar Shift Dial: +{wheelShift}</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setWheelShift(s => (s + 25) % 26)}
                    className="rounded border border-current/25 px-2 py-0.5 font-bold"
                  >
                    -1
                  </button>
                  <button
                    type="button"
                    onClick={() => setWheelShift(s => (s + 1) % 26)}
                    className="rounded border border-current/25 px-2 py-0.5 font-bold"
                  >
                    +1
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={25}
                value={wheelShift}
                onChange={e => setWheelShift(Number(e.target.value))}
                style={{ touchAction: 'none' }}
                className="w-full accent-[#b88635]"
              />
              <div className="grid grid-cols-1 gap-1 rounded-lg bg-black/5 p-2 font-mono text-[10px]">
                <div>Caesar (+{wheelShift}): A→{caesarCipher('A', wheelShift)}, {decoderSampleInput}→{decoderSampleOut}</div>
                <div>Atbash Mirror: A↔Z, B↔Y, C↔X, D↔W, E↔V, M↔N</div>
                <div>A1Z26 Numbers: A=1, E=5, H=8, L=12, M=13, Z=26</div>
              </div>
            </div>
          )}
        </div>

        {/* Step 2: Paradox Seal Key */}
        <div className="space-y-1.5 rounded-xl border border-current/15 bg-white/75 p-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 font-bold text-[#263e37]">
              <KeyRound size={12} /> Step 2 — Paradox Seal Key
            </span>
            {isChapterSealUnlocked && (
              <span className="rounded-full bg-[#45695a] px-2 py-0.5 text-[10px] font-bold text-white">
                Sealed: {palmState.sealKeysUnlocked[activeChapter.number]}
              </span>
            )}
          </div>
          <p className="opacity-90">{activeChapter.paradoxPrompt}</p>
          {!isChapterSealUnlocked && (
            <div className="flex gap-1.5 pt-1">
              <input
                type="text"
                value={sealInput}
                onChange={e => setSealInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') handleForgeSeal();
                }}
                placeholder="Enter single seal key word…"
                className="min-w-0 flex-1 rounded-lg border border-current/25 bg-white px-2.5 py-1.5 text-xs uppercase"
              />
              <button
                type="button"
                onClick={handleForgeSeal}
                className="rounded-lg bg-[#b88635] px-3 py-1.5 font-semibold text-white"
              >
                Forge Seal
              </button>
            </div>
          )}
        </div>

        {palmFeedback && (
          <div className="rounded-lg border border-[#45695a]/30 bg-[#45695a]/10 px-3 py-2 font-medium text-[#263e37]">
            {palmFeedback}
          </div>
        )}

        {isChapterSealUnlocked && (
          <div className="rounded-xl border border-[#45695a]/30 bg-white/85 p-3 leading-relaxed text-[#263e37]">
            <strong>Wednesday’s Reflection:</strong> {activeChapter.wednesdayPhilosophicalNote}
          </div>
        )}
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleResetPalmTrail}
          className="inline-flex items-center gap-1 rounded-lg border border-current/20 px-2.5 py-1 text-[11px] font-semibold opacity-80 hover:opacity-100"
        >
          <RotateCcw size={11} /> Reset Folio Trail
        </button>
      </div>
    </div>
  );
}

export default WednesdayParlor;
