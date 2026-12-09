import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  CheckCircle2,
  ChevronRight,
  Compass,
  HelpCircle,
  KeyRound,
  PanelRightOpen,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Sparkles,
  Square,
  Volume2,
  Wind,
} from 'lucide-react';
import { BrassDecoderWheel } from './BrassDecoderWheel';
import { CipherMakerDrawer } from './CipherMakerDrawer';
import { SlideOutCloset, SpatialRoomShell } from './SpatialRoomShell';
import { lookupWordOfflineAsync, type LexicalEntry } from '../lib/dictionary';
import { useI18n } from '../lib/i18n';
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
  createScrambledRackOrder,
  dealWordRack,
  isSpoilerRackOrder,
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
  activeGame?: ParlorGameId;
  onSelectGame?: (game: ParlorGameId) => void;
  closetOpen?: boolean;
  onToggleCloset?: (open: boolean) => void;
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
      const matchedBank = PLAYABLE_RACK_BANKS.find(b => b.id === parsed?.bankId);
      if (parsed && matchedBank) {
        if (parsed.playerWords.length === 0 && parsed.wednesdayWords.length === 0 && isSpoilerRackOrder(parsed.rackOrder || [], matchedBank)) {
          return { ...parsed, rackOrder: createScrambledRackOrder(matchedBank) };
        }
        return parsed;
      }
    }
  } catch {}
  const first = PLAYABLE_RACK_BANKS[0];
  return {
    bankId: first.id,
    rackOrder: createScrambledRackOrder(first),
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

export function WednesdayParlor({
  activeGame: controlledGame,
  onSelectGame,
  closetOpen: controlledCloset,
  onToggleCloset,
  onSaveToNotes,
}: WednesdayParlorProps) {
  const [internalGame, setInternalGame] = useState<ParlorGameId>('launcher');
  const [internalCloset, setInternalCloset] = useState(false);
  const activeGame = controlledGame ?? internalGame;
  const closetOpen = controlledCloset ?? internalCloset;
  const setActiveGame = (g: ParlorGameId) => {
    if (onSelectGame) onSelectGame(g);
    else setInternalGame(g);
  };
  const setClosetOpen = (open: boolean) => {
    if (onToggleCloset) onToggleCloset(open);
    else setInternalCloset(open);
  };

  const { t } = useI18n();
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
  const [wheelShift, setWheelShift] = useState(0);
  const [showPalmWheel, setShowPalmWheel] = useState(true);
  const [showCipherMaker, setShowCipherMaker] = useState(false);
  const [hintTier, setHintTier] = useState<0 | 1 | 2>(0);

  // Stop voice cleanly when switching parlor views
  const switchParlorView = useCallback((next: ParlorGameId) => {
    stopSpeaking();
    setPoetrySpeaking(false);
    setActiveStanzaIdx(-1);
    setClosetOpen(false);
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
      rackOrder: createScrambledRackOrder(nextBank),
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
    if (mountedRef.current) {
      setInspectedEntry(entry);
      setClosetOpen(true);
    }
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
    setWheelShift(0);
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
            {t('parlorTitle')}
          </div>
          <p className="mt-1 opacity-85">
            {t('parlorSubtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {/* Card 1: Chess */}
          <button
            type="button"
            onClick={() => switchParlorView('chess')}
            className="surface-locked-ink text-[#1f2f28] group flex flex-col justify-between rounded-2xl border border-[#45695a]/25 bg-[#f7f3e8] p-4 text-left shadow-sm transition hover:border-[#45695a] hover:bg-[#efe9d8]"
          >
            <div className="flex items-start justify-between gap-2">
              <ChessKingEmblem className="h-14 w-14 shrink-0" />
              <span className="rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[10px] font-bold text-[#263e37]">
                {chessInProgress ? `${t('moveLabel')} ${chessBundle.game.fullmove}` : t('readyLabel')}
              </span>
            </div>
            <div className="mt-2">
              <div className="text-sm font-bold text-[#263e37]">{t('chessVsWednesday')}</div>
              <p className="mt-0.5 text-xs text-[#45504a]">
                {t('chessCardDesc')}
              </p>
            </div>
            <div className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-[#45695a]">
              {t('openBoard')} <ChevronRight size={13} />
            </div>
          </button>

          {/* Card 2: Word Rack */}
          <button
            type="button"
            onClick={() => switchParlorView('words')}
            className="surface-locked-ink text-[#1f2f28] group flex flex-col justify-between rounded-2xl border border-[#8c6d46]/30 bg-[#f7f3e8] p-4 text-left shadow-sm transition hover:border-[#8c6d46] hover:bg-[#efe9d8]"
          >
            <div className="flex items-start justify-between gap-2">
              <WordRackEmblem className="h-14 w-24 shrink-0" />
              <span className="rounded-full bg-[#8c6d46]/15 px-2 py-0.5 text-[10px] font-bold text-[#614726]">
                {wordsInProgress ? `${wordState.playerScore} pts` : t('tiles7Label')}
              </span>
            </div>
            <div className="mt-2">
              <div className="text-sm font-bold text-[#1f2f28]">{t('wordRackTitle')}</div>
              <p className="mt-0.5 text-xs text-[#45504a]">
                {t('wordRackCardDesc')}
              </p>
            </div>
            <div className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-[#7a5837]">
              {t('drawTiles')} <ChevronRight size={13} />
            </div>
          </button>

          {/* Card 3: Poetry Parlor */}
          <button
            type="button"
            onClick={() => switchParlorView('poetry')}
            className="surface-locked-ink text-[#1f2f28] group flex flex-col justify-between rounded-2xl border border-[#45695a]/25 bg-[#f7f3e8] p-4 text-left shadow-sm transition hover:border-[#45695a] hover:bg-[#efe9d8]"
          >
            <div className="flex items-start justify-between gap-2">
              <PoetryScrollEmblem className="h-14 w-14 shrink-0" />
              <span className="rounded-full bg-[#45695a]/15 px-2 py-0.5 text-[10px] font-bold text-[#263e37]">
                {t('classics24Label')}
              </span>
            </div>
            <div className="mt-2">
              <div className="text-sm font-bold text-[#1f2f28]">{t('poetryParlorTitle')}</div>
              <p className="mt-0.5 text-xs text-[#45504a]">
                {t('poetryCardDesc')}
              </p>
            </div>
            <div className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-[#45695a]">
              {t('enterParlor')} <ChevronRight size={13} />
            </div>
          </button>

          {/* Card 4: The Palm Folio */}
          <button
            type="button"
            onClick={() => switchParlorView('palm')}
            className="surface-locked-ink text-[#1f2f28] group flex flex-col justify-between rounded-2xl border border-[#8c6d46]/30 bg-[#f7f3e8] p-4 text-left shadow-sm transition hover:border-[#8c6d46] hover:bg-[#efe9d8]"
          >
            <div className="flex items-start justify-between gap-2">
              <PalmFolioEmblem className="h-14 w-14 shrink-0" />
              <span className="rounded-full bg-[#b88635]/20 px-2 py-0.5 text-[10px] font-bold text-[#614726]">
                {solvedSealsCount}/7 {t('sealsLabel')}
              </span>
            </div>
            <div className="mt-2">
              <div className="text-sm font-bold text-[#263e37]">The Palm Folio</div>
              <p className="mt-0.5 text-xs text-[#45504a]">
                {t('palmCardDesc')}
              </p>
            </div>
            <div className="mt-3 inline-flex items-center gap-1 text-[11px] font-semibold text-[#7a5837]">
              {t('openFolio')} <ChevronRight size={13} />
            </div>
          </button>
        </div>
      </div>
    );
  }

  // ======================== VIEW 1: CHESS ========================
  if (activeGame === 'chess') {
    const g = chessBundle.game;
    const isGameOver = g.status === 'checkmate' || g.status === 'stalemate' || g.status === 'draw';

    return (
      <SpatialRoomShell
        zIndexClass="z-50"
        backLabel={t('gamesParlor')}
        breadcrumbs={['Home', 'W.E.D.N.E.S.D.A.Y.', 'Games', 'Chess']}
        title="Chess vs. Wednesday"
        subtitle={`${chessBundle.playerColor === 'w' ? 'Playing White' : 'Playing Black'} · ${
          chessBundle.difficulty === 'steady' ? 'Steady Brother' : 'Sharp Tactician'
        }`}
        onBack={() => switchParlorView('launcher')}
        rightActions={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('pocket-open-stillness', { detail: { door: 'meditate', contextTitle: 'Chess System-2 Pause' } }))}
              className="inline-flex items-center gap-1 rounded-full border border-current/20 px-2.5 py-1.5 text-xs font-semibold hover:bg-black/5"
            >
              <Wind size={12} /> System-2 Pause
            </button>
            <button
              type="button"
              onClick={() => setClosetOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-current/25 px-3 py-1.5 text-xs font-semibold hover:bg-black/5"
            >
              <PanelRightOpen size={13} /> Moves &amp; Captured ({g.moveHistorySan.length})
            </button>
          </div>
        }
      >
        <div className="mx-auto max-w-lg space-y-3">
          {/* Quick Board Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[11px] font-bold uppercase tracking-wide opacity-75">
              {isGameOver
                ? g.status
                : g.status === 'check'
                  ? `${g.turn === 'w' ? 'White' : 'Black'} in Check`
                  : wednesdayThinking
                    ? 'Wednesday’s Turn…'
                    : g.turn === chessBundle.playerColor
                      ? 'Your Move'
                      : 'Wednesday’s Turn'}
            </span>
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
                onClick={handleChessNewGame}
                disabled={wednesdayThinking}
                className="rounded-lg bg-[#45695a] px-2.5 py-1 text-[11px] font-semibold text-white"
              >
                New Game
              </button>
            </div>
          </div>

          {/* Locked 8x8 Chessboard (overflow-anchor: none; dynamic commentary lives below in fixed-height slot) */}
          <div
            className="chessboard-locked mx-auto w-full max-w-[380px] overflow-hidden rounded-xl border-2 border-[#263e37] shadow-md"
            style={{ overflowAnchor: 'none' }}
          >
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
                    className={`parlor-ghost-transition relative flex aspect-square items-center justify-center select-none ${bgClass}`}
                  >
                    {piece && (
                      <span
                        key={`${sq}-${piece.color}-${piece.type}`}
                        className={`parlor-piece-enter text-2xl leading-none sm:text-[30px] ${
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

          {/* Fixed-height status & Wednesday commentary slot strictly BELOW board so squares never shift */}
          <div className="flex h-16 items-center overflow-y-auto rounded-xl border border-[#45695a]/25 bg-[#45695a]/10 px-3 py-2 text-xs">
            {wednesdayThinking ? (
              <span className="font-semibold">Wednesday is studying the board…</span>
            ) : (
              <span className="line-clamp-2 font-medium">{g.wednesdayRemark}</span>
            )}
          </div>

          {/* Promotion Modal Bar */}
          {pendingPromotion && (
            <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl border border-[#8c6d46] bg-[#f7eed7] p-2.5 text-xs text-[#263e37]">
              <span className="font-bold">Promote pawn to:</span>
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
        </div>

        <SlideOutCloset
          open={closetOpen}
          title="Chess Side Closet"
          subtitle="Difficulty, captured material & algebraic log"
          onClose={() => setClosetOpen(false)}
        >
          <div className="space-y-4">
            <div className="space-y-2 rounded-xl border border-current/15 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider opacity-65">Difficulty &amp; Sides</p>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={wednesdayThinking}
                  onClick={() => setChessBundle(p => ({ ...p, difficulty: 'steady' }))}
                  className={`rounded-xl border py-2 text-xs font-semibold ${
                    chessBundle.difficulty === 'steady' ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-current/20'
                  }`}
                >
                  Steady Brother
                </button>
                <button
                  type="button"
                  disabled={wednesdayThinking}
                  onClick={() => setChessBundle(p => ({ ...p, difficulty: 'tactician' }))}
                  className={`rounded-xl border py-2 text-xs font-semibold ${
                    chessBundle.difficulty === 'tactician' ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-current/20'
                  }`}
                >
                  Sharp Tactician
                </button>
              </div>
              <button
                type="button"
                onClick={handleChessFlip}
                disabled={wednesdayThinking}
                className="w-full rounded-xl border border-current/20 py-2 text-xs font-semibold hover:bg-black/5"
              >
                Flip Sides ({chessBundle.playerColor === 'w' ? 'Switch to Black' : 'Switch to White'})
              </button>
            </div>

            <div className="space-y-2 rounded-xl border border-current/15 p-3">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-bold uppercase tracking-wider opacity-65">Captured Material</p>
                <span className="font-bold">
                  {materialBalance === 0
                    ? 'Even'
                    : materialBalance > 0
                      ? `+${materialBalance} White`
                      : `+${Math.abs(materialBalance)} Black`}
                </span>
              </div>
              <div className="space-y-1.5">
                <div>
                  <span className="text-[10px] font-semibold opacity-70">White captures: </span>
                  <span className="text-base tracking-tight">
                    {g.capturedByWhite.length === 0 ? '—' : g.capturedByWhite.map((p, i) => <span key={i}>{PIECE_UNICODE.b[p]}</span>)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-semibold opacity-70">Black captures: </span>
                  <span className="text-base tracking-tight">
                    {g.capturedByBlack.length === 0 ? '—' : g.capturedByBlack.map((p, i) => <span key={i}>{PIECE_UNICODE.w[p]}</span>)}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-current/15 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider opacity-65">Algebraic Move Log</p>
              {g.moveHistorySan.length === 0 ? (
                <p className="opacity-70">No moves played yet.</p>
              ) : (
                <div className="max-h-60 overflow-y-auto rounded-lg bg-black/5 p-2 font-mono text-[11px] leading-relaxed">
                  {Array.from({ length: Math.ceil(g.moveHistorySan.length / 2) }).map((_, i) => (
                    <div key={i}>
                      <strong className="opacity-65">{i + 1}.</strong> {g.moveHistorySan[i * 2]}{' '}
                      {g.moveHistorySan[i * 2 + 1] || ''}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </SlideOutCloset>
      </SpatialRoomShell>
    );
  }

  // ======================== VIEW 2: 7-LETTER WORD RACK ========================
  if (activeGame === 'words') {
    return (
      <SpatialRoomShell
        zIndexClass="z-50"
        backLabel={t('gamesParlor')}
        breadcrumbs={['Home', 'W.E.D.N.E.S.D.A.Y.', 'Games', 'Word Rack']}
        title={t('wordRackTitle')}
        subtitle={`${activeBank.playableWords.length} · ${t('wordRackLangBadge')}`}
        onBack={() => switchParlorView('launcher')}
        rightActions={
          <button
            type="button"
            onClick={() => setClosetOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-current/25 px-3 py-1.5 text-xs font-semibold hover:bg-black/5"
          >
            <PanelRightOpen size={13} /> Definitions &amp; Missed
          </button>
        }
      >
        <div className="mx-auto max-w-xl space-y-3">
          {/* Scoreboards */}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl border border-[#45695a]/25 bg-[#45695a]/10 p-2.5 text-center">
              <div className="text-[10px] font-bold uppercase opacity-70">{t('yourScore')}</div>
              <div className="text-lg font-extrabold">{wordState.playerScore}</div>
              <div className="text-[10px] opacity-75">{wordState.playerWords.length} words</div>
            </div>
            <div className="rounded-xl border border-[#8c6d46]/30 bg-[#8c6d46]/10 p-2.5 text-center">
              <div className="text-[10px] font-bold uppercase opacity-70">Wednesday</div>
              <div className="text-lg font-extrabold">{wordState.wednesdayScore}</div>
              <div className="text-[10px] opacity-75">{wordState.wednesdayWords.length} words</div>
            </div>
          </div>

          <div className="rounded-xl border border-current/15 bg-black/5 px-3 py-2 text-xs">
            {wordState.wednesdayRemark}
          </div>

          {/* Assembled Staging Box */}
          <div className="surface-locked-ink flex min-h-[52px] flex-wrap items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-[#8c6d46]/45 bg-[#f7eed7]/90 px-3 py-2 text-[#1f2f28]">
            {pickedTileIndices.length === 0 ? (
              <span className="text-xs text-[#4a3a26]">{t('tapTilesHint')}</span>
            ) : (
              pickedTileIndices.map(idx => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleToggleTile(idx)}
                  className="parlor-piece-enter parlor-ghost-transition relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#8c6d46] bg-[#fffaf0] text-[#1f2f28] text-sm font-extrabold text-[#263e37] shadow-sm"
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
          <div className="surface-locked-ink flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-[#7a5837]/40 bg-[#e9dcc1] p-3">
            {wordState.rackOrder.map(letterIdx => {
              const ch = activeBank.letters[letterIdx];
              const used = pickedTileIndices.includes(letterIdx);
              return (
                <button
                  key={letterIdx}
                  type="button"
                  disabled={used}
                  onClick={() => handleToggleTile(letterIdx)}
                  className={`parlor-ghost-transition relative flex h-12 w-11 items-center justify-center rounded-xl border text-lg font-extrabold shadow ${
                    used
                      ? 'border-current/10 bg-black/5 opacity-30'
                      : 'border-[#8c6d46] bg-[#f7eed7] text-[#1f2f28] hover:-translate-y-0.5'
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
              <Shuffle size={12} /> {t('shuffleLabel')}
            </button>
            <button
              type="button"
              onClick={() => {
                setPickedTileIndices([]);
                setWordFeedback('');
              }}
              className="rounded-lg border border-current/20 px-2.5 py-1.5 font-semibold"
            >
              {t('clearLabel')}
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
              className="rounded-lg border border-[#45695a]/40 bg-[#45695a]/10 px-2.5 py-1.5 font-semibold"
            >
              {t('letWednesdayPlayWord')}
            </button>
          </div>

          {wordFeedback && (
            <div className="rounded-lg border border-[#8c6d46]/35 bg-[#8c6d46]/10 px-3 py-1.5 text-center text-xs font-medium">
              {wordFeedback}
            </div>
          )}

          {/* Claimed Words Strip (Tap any word to open definition in Side Closet) */}
          {(wordState.playerWords.length > 0 || wordState.wednesdayWords.length > 0) && (
            <div className="space-y-1.5 rounded-xl border border-current/15 p-2.5 text-xs">
              <div className="text-[11px] font-bold opacity-75">
                {t('claimedWordsLabel')}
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
        </div>

        <SlideOutCloset
          open={closetOpen}
          title="Word Rack Side Closet"
          subtitle="Tap-to-define dictionary & rack controls"
          onClose={() => setClosetOpen(false)}
        >
          <div className="space-y-4">
            <div className="space-y-2 rounded-xl border border-current/15 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider opacity-65">Tap Definition</p>
              {inspectedEntry ? (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <strong className="text-sm uppercase">{inspectedEntry.word}</strong>
                    <span className="text-[10px] opacity-70">{inspectedEntry.meanings[0]?.partOfSpeech || 'lexicon'}</span>
                  </div>
                  <p className="leading-relaxed opacity-90">
                    {inspectedEntry.meanings[0]?.definitions[0]?.definition || 'Offline vocabulary entry.'}
                  </p>
                </div>
              ) : (
                <p className="opacity-70">Tap any claimed or missed word to read its offline definition here.</p>
              )}
            </div>

            <div className="space-y-2 rounded-xl border border-current/15 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider opacity-65">Rack Actions</p>
              <button
                type="button"
                onClick={() => setWordState(p => ({ ...p, revealedMissed: true }))}
                className="w-full rounded-xl border border-current/20 px-3 py-2 font-semibold hover:bg-black/5"
              >
                Finish Rack &amp; Reveal Missed Words
              </button>
              <button
                type="button"
                onClick={() => {
                  handleNewWordRack();
                  setClosetOpen(false);
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#8c6d46] px-3 py-2 font-semibold text-white"
              >
                <RefreshCw size={12} /> Deal New 7-Letter Rack
              </button>
            </div>

            {wordState.revealedMissed && (
              <div className="space-y-2 rounded-xl border border-current/15 bg-black/5 p-3">
                <div className="font-bold">
                  Missed Words ({missedRackWords.length}) — 7-letter target: {activeBank.stretchWord}
                </div>
                <div className="flex flex-wrap gap-1.5">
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
        </SlideOutCloset>
      </SpatialRoomShell>
    );
  }

  // ======================== VIEW 3: POETRY PARLOR ========================
  if (activeGame === 'poetry') {
    return (
      <SpatialRoomShell
        zIndexClass="z-50"
        backLabel={t('gamesParlor')}
        breadcrumbs={['Home', 'W.E.D.N.E.S.D.A.Y.', 'Games', 'Poetry Parlor']}
        title={activePoem.title}
        subtitle={`${activePoem.author} • ${activePoem.year}`}
        onBack={() => switchParlorView('launcher')}
        rightActions={
          <button
            type="button"
            onClick={() => setClosetOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-current/25 px-3 py-1.5 text-xs font-semibold hover:bg-black/5"
          >
            <PanelRightOpen size={13} /> {t('stanzasAndSave')}
          </button>
        }
      >
        <div className="mx-auto max-w-2xl space-y-3">
          {/* Primary Reading Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {!poetrySpeaking ? (
                <button
                  type="button"
                  onClick={() => void handleRecitePoem()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#45695a] px-3 py-1.5 font-semibold text-white"
                >
                  <Volume2 size={13} /> {t('listenWedVoice')}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStopPoem}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#9e3f32] px-3 py-1.5 font-semibold text-white"
                >
                  <Square size={11} /> {t('stopVoice')}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={handleNextPoem}
              className="inline-flex items-center gap-1 rounded-full border border-[#45695a]/40 bg-[#45695a]/10 px-3 py-1.5 font-semibold"
            >
              <RefreshCw size={12} /> {t('nextPoem')}
            </button>
          </div>

          {/* Poem Scroll Card */}
          <div className="surface-locked-ink rounded-2xl border border-[#8c6d46]/30 bg-[#f9f4e7] p-4 shadow-sm text-[#1f2f28]">
            <h4 className="font-serif text-base font-bold text-[#263e37]">{activePoem.title}</h4>
            <div className="mb-3 text-xs font-medium text-[#7a5837]">
              {activePoem.author} ({activePoem.year})
            </div>
            <div className="space-y-3 font-serif text-[14px] leading-relaxed">
              {activePoem.stanzas.map((stanza, idx) => (
                <p
                  key={idx}
                  className={`parlor-ghost-transition whitespace-pre-line rounded-lg px-2.5 py-1.5 ${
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
            <div className="font-bold">{t('spotTheTurn')}</div>
            <p className="font-medium opacity-90">{activePoem.turnQuestion}</p>
            <div className="space-y-1.5">
              {activePoem.choices.map((choice, idx) => {
                const isSelected = poetryState.selectedChoice === idx;
                const isCorrect = idx === activePoem.correctIndex;
                let btnStyle = 'surface-locked-ink border-current/20 bg-white/90 text-[#1f2f28] hover:bg-white';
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
                    className={`parlor-ghost-transition flex w-full items-start gap-2 rounded-xl border px-3 py-2 text-left ${btnStyle}`}
                  >
                    <span className="font-bold">{String.fromCharCode(65 + idx)}.</span>
                    <span>{choice}</span>
                  </button>
                );
              })}
            </div>

            {poetryState.selectedChoice !== null && (
              <div className="surface-locked-ink mt-2 rounded-xl border border-[#45695a]/30 bg-white/90 p-2.5 leading-relaxed text-[#1f2f28]">
                <strong>{t('wednesdayReflection')}</strong> {activePoem.wednesdayCommentary}
              </div>
            )}
          </div>
        </div>

        <SlideOutCloset
          open={closetOpen}
          title="Poetry Side Closet"
          subtitle="Stanza controls & Save to Notes"
          onClose={() => setClosetOpen(false)}
        >
          <div className="space-y-4">
            <div className="space-y-2 rounded-xl border border-current/15 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider opacity-65">Recitation &amp; Save</p>
              {!poetrySpeaking ? (
                <button
                  type="button"
                  onClick={() => void handleRecitePoem()}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#45695a] px-3 py-2 font-semibold text-white"
                >
                  <Volume2 size={13} /> Recite Stanza by Stanza
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStopPoem}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#9e3f32] px-3 py-2 font-semibold text-white"
                >
                  <Square size={11} /> Stop Voice
                </button>
              )}
              <button
                type="button"
                onClick={handleSavePoemToNotes}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-current/20 px-3 py-2 font-semibold hover:bg-black/5"
              >
                <BookmarkPlus size={13} /> {poemSavedToast ? t('savedToNotesCheck') : t('savePoemNotes')}
              </button>
            </div>

            <div className="space-y-2 rounded-xl border border-current/15 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider opacity-65">
                Stanzas ({activePoem.stanzas.length})
              </p>
              <div className="space-y-1.5">
                {activePoem.stanzas.map((stanza, idx) => (
                  <div
                    key={idx}
                    className={`rounded-lg border px-2.5 py-2 text-[11px] ${
                      activeStanzaIdx === idx + 1 ? 'border-[#45695a] bg-[#45695a]/15 font-semibold' : 'border-current/12 opacity-85'
                    }`}
                  >
                    <span className="font-bold">Stanza {idx + 1}:</span> {stanza.split('\n')[0]}
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl border border-current/15 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider opacity-65">Wednesday’s Commentary</p>
              <p className="leading-relaxed opacity-90">{activePoem.wednesdayCommentary}</p>
            </div>
          </div>
        </SlideOutCloset>
      </SpatialRoomShell>
    );
  }

  // ======================== VIEW 4: THE PALM FOLIO ========================
  const decoderSampleInput = 'HELLO';
  const decoderSampleOut = caesarCipher(decoderSampleInput, wheelShift);

  return (
    <SpatialRoomShell
      zIndexClass="z-50"
      backLabel={t('gamesParlor')}
      breadcrumbs={['Home', 'W.E.D.N.E.S.D.A.Y.', 'Games', 'The Palm Folio']}
      title="The Palm Folio"
      subtitle={`${solvedSealsCount} / 7 Seals Forged · Chapter ${activeChapter.number}`}
      onBack={() => switchParlorView('launcher')}
      rightActions={
        <button
          type="button"
          onClick={() => setClosetOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full border border-current/25 px-3 py-1.5 text-xs font-semibold hover:bg-black/5"
        >
          <PanelRightOpen size={13} /> Hints &amp; Wheel ({hintTier}/2)
        </button>
      }
    >
      <div className="mx-auto max-w-2xl space-y-3">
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
                className={`parlor-ghost-transition flex flex-col items-center justify-center rounded-xl border py-2 text-[11px] font-bold ${
                  isCurrent
                    ? 'border-[#b88635] bg-[#b88635] text-white'
                    : sealed
                      ? 'border-[#45695a]/50 bg-[#45695a]/15'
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
        <div className="surface-locked-ink space-y-2.5 rounded-2xl border border-[#8c6d46]/35 bg-[#f7f1e1] p-3.5 text-xs text-[#1f2f28]">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-sm font-bold">{activeChapter.principle}</div>
              <div className="font-serif italic text-[#7a5837]">{activeChapter.latinAxis}</div>
            </div>
            <span className="rounded-full bg-[#b88635]/25 px-2.5 py-0.5 text-[10px] font-bold text-[#4a3214]">
              Cipher Lock #{activeChapter.number}
            </span>
          </div>

          <p className="rounded-xl border border-[#8c6d46]/25 bg-white/70 px-3 py-2 italic leading-relaxed text-[#3c3428]">
            “{activeChapter.journalWhisper}”
          </p>

          {/* Step 1: Margin Cipher Box */}
          <div className="space-y-1.5 rounded-xl border border-current/15 bg-white/75 p-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold">Step 1 — Decode Margin Cipher</span>
              {isChapterCipherDecoded && (
                <span className="parlor-piece-enter inline-flex items-center gap-1 text-[11px] font-bold text-[#45695a]">
                  <CheckCircle2 size={12} /> {activeChapter.decodedCipherWord}
                </span>
              )}
            </div>
            <div className="rounded-lg bg-[#263e37] px-3 py-2 font-mono text-sm font-bold tracking-wider text-[#f7eed7]">
              {activeChapter.ciphertext}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowPalmWheel(v => !v)}
                className="rounded-full border border-[#8c6d46]/45 bg-white/85 px-2.5 py-0.5 text-[10px] font-bold text-[#5b411d]"
              >
                {showPalmWheel ? 'Hide Brass Wheel' : 'Open Brass Wheel'}
              </button>
              <button
                type="button"
                onClick={() => setShowCipherMaker(v => !v)}
                className="rounded-full border border-[#45695a]/45 bg-white/85 px-2.5 py-0.5 text-[10px] font-bold text-[#2f5d4b]"
              >
                {showCipherMaker ? 'Close Cipher Maker' : 'Maker’s Cipher Bench'}
              </button>
            </div>

            {showPalmWheel && (
              <BrassDecoderWheel
                cipherMethod={activeChapter.cipherMethod}
                cipherLabel={activeChapter.cipherLabel}
                shift={wheelShift}
                onShiftChange={setWheelShift}
              />
            )}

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
                  className="min-w-0 flex-1 rounded-lg border border-[#8c6d46]/45 bg-white px-2.5 py-1.5 text-xs text-[#1f2f28] placeholder:text-[#6b766f]"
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

          {/* Step 2: Paradox Seal Key */}
          <div className="space-y-1.5 rounded-xl border border-current/15 bg-white/75 p-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 font-bold">
                <KeyRound size={12} /> Step 2 — Paradox Seal Key
              </span>
              {isChapterSealUnlocked && (
                <span className="parlor-piece-enter inline-flex items-center gap-1 rounded-full border border-[#8c6d46] bg-[#b88635] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white shadow-sm">
                  ★ SEAL #{activeChapter.number} FORGED · {palmState.sealKeysUnlocked[activeChapter.number]}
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
                  className="min-w-0 flex-1 rounded-lg border border-[#8c6d46]/45 bg-white px-2.5 py-1.5 text-xs uppercase text-[#1f2f28] placeholder:text-[#6b766f]"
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
            <div className="parlor-piece-enter rounded-lg border border-[#45695a]/30 bg-[#45695a]/10 px-3 py-2 font-medium">
              {palmFeedback}
            </div>
          )}

          {isChapterSealUnlocked && (
            <div className="parlor-piece-enter rounded-xl border border-[#45695a]/30 bg-white/85 p-3 leading-relaxed">
              <strong>Wednesday’s Reflection:</strong> {activeChapter.wednesdayPhilosophicalNote}
            </div>
          )}
        </div>
      </div>

      {showCipherMaker && <div className="mx-auto mt-3 max-w-2xl"><CipherMakerDrawer /></div>}

      <SlideOutCloset
        open={closetOpen}
        title="Palm Folio Cipher Closet"
        subtitle="2-Tier Hint Ladder & Brass Decoder Wheel"
        onClose={() => setClosetOpen(false)}
      >
        <div className="space-y-4">
          <div className="space-y-2 rounded-xl border border-[#8c6d46]/30 p-3">
            <div className="flex items-center justify-between">
              <p className="font-bold">2-Tier Cipher Hint Ladder</p>
              <button
                type="button"
                onClick={() => setHintTier(t => (t < 2 ? ((t + 1) as 0 | 1 | 2) : 0))}
                className="inline-flex items-center gap-1 rounded-full bg-[#b88635] px-2.5 py-1 text-[11px] font-semibold text-white"
              >
                <HelpCircle size={11} /> {hintTier === 0 ? 'Reveal Hint 1' : hintTier === 1 ? 'Reveal Hint 2' : 'Hide Hints'}
              </button>
            </div>
            {hintTier === 0 ? (
              <p className="opacity-75">Tap above for a gentle step-by-step clue without spoiling the chapter key.</p>
            ) : (
              <div className="space-y-1.5 rounded-lg bg-[#8c6d46]/10 p-2.5 text-xs">
                {hintTier >= 1 && (
                  <div>
                    <strong>Hint 1:</strong> {activeChapter.hints[0]}
                  </div>
                )}
                {hintTier >= 2 && (
                  <div>
                    <strong>Hint 2:</strong> {activeChapter.hints[1]}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="space-y-2 rounded-xl border border-[#8c6d46]/30 p-3">
            <button
              type="button"
              onClick={() => setShowDecoderHelper(v => !v)}
              className="flex w-full items-center justify-between font-bold"
            >
              <span className="inline-flex items-center gap-1.5">
                <Compass size={14} /> Brass Decoder Wheel
              </span>
              <span className="text-[11px] opacity-70">{showDecoderHelper ? 'Hide' : 'Expand'}</span>
            </button>

            <div className="space-y-2 border-t border-current/10 pt-2 text-[11px]">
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
          </div>

          <button
            type="button"
            onClick={handleResetPalmTrail}
            className="inline-flex w-full items-center justify-center gap-1 rounded-xl border border-current/20 px-3 py-2 text-xs font-semibold opacity-80 hover:opacity-100"
          >
            <RotateCcw size={12} /> Reset Folio Trail
          </button>
        </div>
      </SlideOutCloset>
    </SpatialRoomShell>
  );
}

export default WednesdayParlor;
