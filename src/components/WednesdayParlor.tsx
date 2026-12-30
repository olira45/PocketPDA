import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PalmFolioTrilogy } from './PalmFolioTrilogy';
import MemoryPulse64 from './MemoryPulse64';
import BattleshipGame from './BattleshipGame';
import ClassicBoardGamesSuite from './ClassicBoardGamesSuite';
import { StauntonVectorPiece64 } from './StauntonVectorPieces64';
import { MineHuntApp } from './palmpda/MineHuntApp';
import { useTheme } from '../lib/theme';
import type { PalmDifficulty } from '../lib/palm-data-v2';

function loadMineHuntBestTimes(): Record<PalmDifficulty, number | null> {
  const getTime = (d: PalmDifficulty) => {
    const rec = universalHighScores.getRecord('PARLOR', `minehunt-${d}`);
    return typeof rec.fastestMovesOrTime === 'number' && rec.fastestMovesOrTime > 0
      ? rec.fastestMovesOrTime
      : null;
  };
  return { easy: getTime('easy'), medium: getTime('medium'), hard: getTime('hard') };
}

const SESSION_POEMS_READ = new Set<string>();
let lastRecordedChessWinSig = '';
import { universalHighScores } from '../lib/arcade-scores-v612';
import KidGamesHub from './KidGamesHub';
import { sharedAudioBus64 } from '../lib/engine-64bit';
import { Native64BitEngineStrip } from './Native64BitEngineStrip';
import { ChessCornerCoachCard, WordsKodreeProgressCard } from './Parlor64Upgrades';
import { loadPalmFolioProgress } from './palmFolioData';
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
import { stopSpeaking, speakPoemStanzas, speakUtterance } from '../lib/voice-service';
import { playAppSound, startAmbientSoundscape, stopAmbientSoundscape } from '../lib/sound-fx';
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

export type ParlorGameId =
  | 'launcher'
  | 'chess'
  | 'battleship'
  | 'words'
  | 'poetry'
  | 'palm'
  | 'memory'
  | 'arcade'
  | 'classics'
  | 'minehunt'
  | 'mancala'
  | 'connect4'
  | 'checkers'
  | 'reversi'
  | 'tictactoe';

interface WednesdayParlorProps {
  activeGame?: ParlorGameId;
  onSelectGame?: (game: ParlorGameId) => void;
  closetOpen?: boolean;
  onToggleCloset?: (open: boolean) => void;
  onSaveToNotes: (title: string, body: string) => void;
  kidMode?: boolean;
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
  kidMode = false,
}: WednesdayParlorProps) {
  const [coachEnabled, setCoachEnabled] = useState(false);
  const [poetryRhymeMeter, setPoetryRhymeMeter] = useState(false);
  const [stanzaChallengePick, setStanzaChallengePick] = useState<string | null>(null);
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
  const { isDark } = useTheme();
  const [launcherTab, setLauncherTab] = useState<'parlor' | 'arcade' | 'classic'>('parlor');
  const [mineBestTimes, setMineBestTimes] = useState(loadMineHuntBestTimes);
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
    setStanzaChallengePick(null);
  }, [poetryState.poemId]);

  useEffect(() => {
    try {
      localStorage.setItem(POETRY_STORAGE_KEY, JSON.stringify(poetryState));
    } catch {}
  }, [poetryState]);

  // --- Palm Folio State ---
  const [palmState, setPalmState] = useState<HermeticProgressState>(loadHermeticProgress);
  const [chessTheme, setChessTheme] = useState<'sage' | 'walnut' | 'slate'>('sage');
  const [poetryAmbience, setPoetryAmbience] = useState<'none' | 'campfire' | 'harp'>('none');

  useEffect(() => {
    if (activeGame !== 'poetry' || poetryAmbience === 'none') {
      stopAmbientSoundscape();
      return;
    }
    startAmbientSoundscape(poetryAmbience);
    return () => stopAmbientSoundscape();
  }, [activeGame, poetryAmbience]);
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

  // If user flipped sides onto White while Wednesday's side needs to open (or mid-turn wait)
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
    playAppSound('page');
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
  const trilogySolvedCount = useMemo(
    () => Object.values(loadPalmFolioProgress().solvedTrials || {}).filter(Boolean).length,
    [activeGame]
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
  useEffect(() => {
    if (wordState.playerScore > 0) {
      universalHighScores.recordScore('PARLOR', 'word-rack-64', wordState.playerScore, wordState.playerWords.length);
    }
  }, [wordState.playerScore, wordState.playerWords.length]);

  useEffect(() => {
    const g = chessBundle.game;
    const sig = g.moveHistorySan.join(',');
    if (g.status === 'checkmate' && g.turn !== chessBundle.playerColor && sig && sig !== lastRecordedChessWinSig) {
      lastRecordedChessWinSig = sig;
      const prev = universalHighScores.getRecord('PARLOR', 'chess-64');
      universalHighScores.recordScore('PARLOR', 'chess-64', prev.highScore + 1, prev.bestStreak + 1, g.fullmove);
    }
  }, [chessBundle.game.status, chessBundle.game.turn, chessBundle.playerColor, chessBundle.game.fullmove, chessBundle.game.moveHistorySan]);

  useEffect(() => {
    if (activeGame === 'poetry' && activePoem?.id && !SESSION_POEMS_READ.has(activePoem.id)) {
      SESSION_POEMS_READ.add(activePoem.id);
      const prev = universalHighScores.getRecord('PARLOR', 'poetry-parlor-64');
      const nextCount = Math.min(24, Math.max(prev.highScore, SESSION_POEMS_READ.size));
      universalHighScores.recordScore('PARLOR', 'poetry-parlor-64', nextCount, prev.bestStreak + 1);
    }
  }, [activeGame, activePoem?.id]);

  const chessBest = universalHighScores.getRecord('PARLOR', 'chess-64');
  const wordBest = universalHighScores.getRecord('PARLOR', 'word-rack-64');
  const poetryBest = universalHighScores.getRecord('PARLOR', 'poetry-parlor-64');
  const folioBest = universalHighScores.getRecord('PARLOR', 'palm-folio-trilogy-64');

  if (activeGame === 'launcher') {
    const chessInProgress = chessBundle.game.moveHistorySan.length > 0;
    const wordsInProgress = wordState.playerWords.length > 0 || wordState.wednesdayWords.length > 0;
    const lightCard = isDark
      ? 'border-white/10 bg-[#1a2230] text-slate-100 hover:border-emerald-400/50 hover:bg-[#222d3f]'
      : 'border-[#45695a]/25 bg-[#f7f3e8] text-[#1f2f28] hover:border-[#45695a] hover:bg-[#efe9d8]';
    const cardHeading = isDark ? 'text-white' : 'text-[#263e37]';
    const cardDesc = isDark ? 'text-slate-300' : 'text-[#45504a]';
    const badgeCls = isDark
      ? 'bg-emerald-500/20 text-emerald-200'
      : 'bg-[#45695a]/15 text-[#263e37]';
    const ctaCls = isDark ? 'text-emerald-300' : 'text-[#45695a]';

    return (
      <div className="space-y-4">
        <div
          className={`rounded-xl border px-3.5 py-3 text-xs leading-relaxed ${
            isDark
              ? 'border-emerald-400/25 bg-[#12201b] text-slate-100'
              : 'border-[#45695a]/25 bg-[#45695a]/10 text-[#263e37]'
          }`}
        >
          <div className={`flex items-center gap-2 font-bold ${isDark ? 'text-emerald-200' : 'text-[#263e37]'}`}>
            <Sparkles size={14} className={isDark ? 'text-emerald-300' : 'text-[#45695a]'} />
            {t('parlorTitle')}
          </div>
          <p className={`mt-1 ${isDark ? 'text-slate-300' : 'opacity-85'}`}>
            {t('parlorSubtitle')}
          </p>
        </div>

        {/* Strict non-overlapping Parlor | Arcade | Classic tab bar */}
        <div
          role="tablist"
          aria-label="Game categories"
          className={`grid grid-cols-3 gap-1 rounded-2xl border p-1 ${
            isDark ? 'border-white/10 bg-black/30' : 'border-[#dcd7c5] bg-[#efece2]'
          }`}
        >
          {(
            [
              ['parlor', 'Parlor'],
              ['arcade', 'Arcade'],
              ['classic', 'Classic'],
            ] as const
          ).map(([tabId, label]) => (
            <button
              key={tabId}
              type="button"
              role="tab"
              aria-selected={launcherTab === tabId}
              onClick={() => setLauncherTab(tabId)}
              className={`rounded-xl py-2 text-xs font-bold transition ${
                launcherTab === tabId
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : isDark
                    ? 'text-slate-300 hover:bg-white/10'
                    : 'text-[#263e37] hover:bg-black/5'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <Native64BitEngineStrip subsystem={kidMode ? 'KID PARLOR · GAMES ACTIVE' : launcherTab === 'parlor' ? 'PARLOR · 6 STRATEGY GAMES' : launcherTab === 'arcade' ? 'ARCADE · 25 ATARI CLASSICS' : 'CLASSIC · MINEHUNT & 5 BOARDS'} lookupMs={12} ramMb={42.4} compact />

        {launcherTab === 'parlor' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* Battleship 10x10 Naval Strategy */}
            <button
              type="button"
              onClick={() => switchParlorView('battleship')}
              className="group flex flex-col justify-between rounded-2xl border border-sky-400/45 bg-gradient-to-br from-[#0b1524] via-[#102038] to-[#142a44] p-4 text-left text-slate-100 shadow-md transition hover:border-sky-300 sm:col-span-2"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-sky-400/50 bg-sky-500/15 text-2xl">
                  🚢
                </span>
                <span className="rounded-full border border-sky-400/45 bg-sky-500/20 px-2.5 py-0.5 text-[10px] font-bold text-sky-200">
                  Dual 10×10 (A1–J10) · 5 Ships
                </span>
              </div>
              <div className="mt-2">
                <div className="text-sm font-black tracking-wide text-sky-200">Battleship Naval Command</div>
                <p className="mt-0.5 text-xs text-slate-300">
                  Full 10×10 fleet strategy vs. Wednesday with sonar pings, Carrier–Destroyer deployment, red/white pegs, and optional parity Coach.
                </p>
              </div>
              <div className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-sky-300">
                Launch Fleet Grid <ChevronRight size={13} />
              </div>
            </button>

            {/* Chess */}
            <button
              type="button"
              onClick={() => switchParlorView('chess')}
              className={`group flex flex-col justify-between rounded-2xl border p-4 text-left shadow-sm transition ${lightCard}`}
            >
              <div className="flex items-start justify-between gap-2">
                <ChessKingEmblem className="h-14 w-14 shrink-0" />
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badgeCls}`}>
                  {chessInProgress ? `${t('moveLabel')} ${chessBundle.game.fullmove}` : t('readyLabel')} · 🏆 {chessBest.highScore}W
                </span>
              </div>
              <div className="mt-2">
                <div className={`text-sm font-bold ${cardHeading}`}>{t('chessVsWednesday')}</div>
                <p className={`mt-0.5 text-xs ${cardDesc}`}>{t('chessCardDesc')}</p>
              </div>
              <div className={`mt-3 inline-flex items-center gap-1 text-[11px] font-semibold ${ctaCls}`}>
                {t('openBoard')} <ChevronRight size={13} />
              </div>
            </button>

            {/* Word Rack */}
            <button
              type="button"
              onClick={() => switchParlorView('words')}
              className={`group flex flex-col justify-between rounded-2xl border p-4 text-left shadow-sm transition ${lightCard}`}
            >
              <div className="flex items-start justify-between gap-2">
                <WordRackEmblem className="h-14 w-24 shrink-0" />
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badgeCls}`}>
                  {wordsInProgress ? `${wordState.playerScore} pts` : t('tiles7Label')} · 🏆 {wordBest.highScore}
                </span>
              </div>
              <div className="mt-2">
                <div className={`text-sm font-bold ${cardHeading}`}>{t('wordRackTitle')}</div>
                <p className={`mt-0.5 text-xs ${cardDesc}`}>{t('wordRackCardDesc')}</p>
              </div>
              <div className={`mt-3 inline-flex items-center gap-1 text-[11px] font-semibold ${ctaCls}`}>
                {t('drawTiles')} <ChevronRight size={13} />
              </div>
            </button>

            {/* Poetry Parlor */}
            <button
              type="button"
              onClick={() => switchParlorView('poetry')}
              className={`group flex flex-col justify-between rounded-2xl border p-4 text-left shadow-sm transition ${lightCard}`}
            >
              <div className="flex items-start justify-between gap-2">
                <PoetryScrollEmblem className="h-14 w-14 shrink-0" />
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badgeCls}`}>
                  {t('classics24Label')} · 🏆 {poetryBest.highScore}/24
                </span>
              </div>
              <div className="mt-2">
                <div className={`text-sm font-bold ${cardHeading}`}>{t('poetryParlorTitle')}</div>
                <p className={`mt-0.5 text-xs ${cardDesc}`}>{t('poetryCardDesc')}</p>
              </div>
              <div className={`mt-3 inline-flex items-center gap-1 text-[11px] font-semibold ${ctaCls}`}>
                {t('enterParlor')} <ChevronRight size={13} />
              </div>
            </button>

            {/* The Palm Folio */}
            <button
              type="button"
              onClick={() => switchParlorView('palm')}
              className={`group flex flex-col justify-between rounded-2xl border p-4 text-left shadow-sm transition ${lightCard}`}
            >
              <div className="flex items-start justify-between gap-2">
                <PalmFolioEmblem className="h-14 w-14 shrink-0" />
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badgeCls}`}>
                  {Math.max(trilogySolvedCount, folioBest.highScore)}/21 {t('sealsLabel')} · 🏆
                </span>
              </div>
              <div className="mt-2">
                <div className={`text-sm font-bold ${cardHeading}`}>The Palm Folio</div>
                <p className={`mt-0.5 text-xs ${cardDesc}`}>{t('palmCardDesc')}</p>
              </div>
              <div className={`mt-3 inline-flex items-center gap-1 text-[11px] font-semibold ${ctaCls}`}>
                {t('openFolio')} <ChevronRight size={13} />
              </div>
            </button>

            {/* Memory Pulse 64 */}
            <button
              type="button"
              onClick={() => switchParlorView('memory')}
              className="group flex flex-col justify-between rounded-2xl border border-amber-500/45 bg-gradient-to-br from-[#0b101b] via-[#121826] to-[#1a1510] p-4 text-left text-zinc-100 shadow-md transition hover:border-amber-400 sm:col-span-2"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/50 bg-amber-500/15 text-xl">
                  🎛️
                </span>
                <span className="rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-0.5 font-mono text-[10px] font-bold text-amber-200">
                  🏆 BEST: {String(universalHighScores.getRecord('PARLOR', 'memory-pulse-64').highScore).padStart(2, '0')} · 4-PAD SYNTH
                </span>
              </div>
              <div className="mt-2">
                <div className="text-sm font-black tracking-wide text-amber-200">Memory Pulse 64</div>
                <p className="mt-0.5 text-xs text-zinc-300">
                  4-color tactile hardware pattern memory (Emerald, Ruby, Amber, Sapphire) with acoustic tones, live step counter, and persistent high score.
                </p>
              </div>
              <div className="mt-3 inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                Play Pattern Memory <ChevronRight size={13} />
              </div>
            </button>
          </div>
        )}

        {launcherTab === 'arcade' && (
          <div className="grid grid-cols-1 gap-3">
            <button
              type="button"
              onClick={() => {
                sharedAudioBus64.unlock();
                sharedAudioBus64.playTone(392, 0.08, 'triangle', 'PARLOR_ACOUSTIC');
                switchParlorView('arcade');
              }}
              className={`group flex flex-col justify-between rounded-2xl border p-5 text-left shadow-sm transition ${lightCard}`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#3b2114] text-amber-300 shadow-inner">
                  <Sparkles size={22} />
                </span>
                <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                  64-Bit · 25 Atari Classics
                </span>
              </div>
              <div className="mt-3">
                <div className={`text-base font-bold ${cardHeading}`}>64-Bit Atari Cabinet</div>
                <p className={`mt-1 text-xs ${cardDesc}`}>
                  All 25 upgraded 64-bit Atari classics with the 10-sided decagon stick, CRT scanlines, and isolated high scores.
                </p>
              </div>
              <div className={`mt-3 inline-flex items-center gap-1 text-[11px] font-bold ${ctaCls}`}>
                Launch 64-Bit Cabinet <ChevronRight size={13} />
              </div>
            </button>
          </div>
        )}

        {launcherTab === 'classic' && (
          <div className="grid grid-cols-1 gap-3">
            {/* MineHunt */}
            <button
              type="button"
              onClick={() => switchParlorView('minehunt')}
              className={`group flex flex-col justify-between rounded-2xl border p-4 text-left shadow-sm transition ${lightCard}`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-600 text-xl text-white shadow-sm">
                  ⚑
                </span>
                <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${badgeCls}`}>
                  Easy {mineBestTimes.easy !== null ? `${mineBestTimes.easy}s` : '—'} · Med {mineBestTimes.medium !== null ? `${mineBestTimes.medium}s` : '—'}
                </span>
              </div>
              <div className="mt-2">
                <div className={`text-sm font-bold ${cardHeading}`}>MineHunt</div>
                <p className={`mt-0.5 text-xs ${cardDesc}`}>
                  Classic palmtop mine sweeper with Easy, Medium, and Hard grids, flag mode, and saved best times.
                </p>
              </div>
              <div className={`mt-3 inline-flex items-center gap-1 text-[11px] font-bold ${ctaCls}`}>
                Play MineHunt <ChevronRight size={13} />
              </div>
            </button>

            {/* Classic Board Games Suite (5) */}
            <div className="rounded-2xl border border-amber-500/35 bg-gradient-to-br from-[#23190f] via-[#2d2114] to-[#1a130b] p-4 text-amber-100 shadow-md">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-black tracking-wide text-amber-300">
                    Classic Board Games Suite (5)
                  </div>
                  <p className="mt-0.5 text-xs text-amber-100/80">
                    Authentic rules, CPU (Easy / Medium / Hard) &amp; 2-Player Pass &amp; Play:
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => switchParlorView('classics')}
                  className="inline-flex items-center gap-1 rounded-full bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
                >
                  Open Suite <ChevronRight size={13} />
                </button>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
                {(
                  [
                    { id: 'mancala', title: 'Mancala', sub: 'Kalah Seeds' },
                    { id: 'connect4', title: 'Connect Four', sub: '7×6 Drop' },
                    { id: 'checkers', title: 'Checkers', sub: '8×8 Draughts' },
                    { id: 'reversi', title: 'Reversi', sub: 'Othello 8×8' },
                    { id: 'tictactoe', title: 'Tic-Tac-Toe', sub: '3×3 & 4×4' },
                  ] as const
                ).map(g => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => switchParlorView(g.id)}
                    className="flex flex-col items-start justify-between rounded-xl border border-amber-400/30 bg-black/25 p-2.5 text-left transition hover:border-amber-300 hover:bg-amber-900/40"
                  >
                    <span className="text-xs font-bold text-amber-200">{g.title}</span>
                    <span className="mt-1 text-[10px] text-amber-100/75">{g.sub} →</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeGame === 'minehunt') {
    return (
      <SpatialRoomShell
        zIndexClass="z-50"
        backLabel="Games"
        breadcrumbs={['Home', 'Games', 'Classic', 'MineHunt']}
        title="MineHunt"
        subtitle="Classic palmtop puzzle · Easy, Medium & Hard"
        onBack={() => switchParlorView('launcher')}
      >
        <MineHuntApp
          bestTimes={mineBestTimes}
          onWin={(diff, secs) => {
            const key = `minehunt-${diff}`;
            const prev = universalHighScores.getRecord('PARLOR', key);
            universalHighScores.recordScore('PARLOR', key, prev.highScore + 1, prev.bestStreak + 1, secs);
            setMineBestTimes(loadMineHuntBestTimes());
          }}
        />
      </SpatialRoomShell>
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
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCoachEnabled(c => !c)}
              className={`rounded-full border px-2.5 py-1.5 text-xs font-semibold transition ${
                coachEnabled
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-current/20 hover:bg-black/5'
              }`}
            >
              🎓 Coach: {coachEnabled ? 'ON' : 'OFF'}
            </button>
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
          <Native64BitEngineStrip subsystem="64-SQUARE BITBOARD ENGINE" lookupMs={0.4} ramMb={38.2} compact />
          {/* Quick Board Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-[#141923] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-amber-300 shadow-sm">🏆 {chessBest.highScore}W{chessBest.fastestMovesOrTime ? ` · Best ${chessBest.fastestMovesOrTime}m` : ""} · 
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
            className="chessboard-locked mx-auto w-full max-w-[400px] overflow-hidden rounded-2xl border-2 border-amber-500/75 bg-[#090d16] p-2 shadow-[0_18px_40px_rgba(0,0,0,0.72)] ring-1 ring-amber-300/35"
            style={{ overflowAnchor: 'none' }}
          >
            <div className="grid grid-cols-8 overflow-hidden rounded-xl border border-amber-400/45 shadow-inner">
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

                let bgClass =
                  chessTheme === 'walnut'
                    ? isLight ? 'bg-[#ede0c4]' : 'bg-[#6b442a]'
                    : chessTheme === 'slate'
                      ? isLight ? 'bg-[#dce4ea]' : 'bg-[#2a3946]'
                      : isLight ? 'bg-[#e8e2d0]' : 'bg-[#28483c]';
                if (isLast) bgClass = isLight ? 'bg-[#e7d48c] ring-1 ring-inset ring-amber-400/80' : 'bg-[#5d7238] ring-1 ring-inset ring-amber-300/70';
                if (isSelected) bgClass = 'bg-[#d9a638] ring-2 ring-inset ring-amber-100';
                if (isInCheckSq) bgClass = 'bg-[#c93b3b] ring-2 ring-inset ring-rose-200';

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
                        key={`${sq}-${piece.color}-${piece.type}-${g.lastMove?.to === sq ? g.moveHistorySan.length : 0}`}
                        className="parlor-piece-enter flex h-full w-full items-center justify-center transition-transform duration-150"
                      >
                        <StauntonVectorPiece64 type={piece.type} color={piece.color} />
                      </span>
                    )}
                    {file === 0 && (
                      <span className="pointer-events-none absolute left-1 top-0.5 text-[9px] font-bold opacity-55">
                        {8 - rank}
                      </span>
                    )}
                    {rank === 7 && (
                      <span className="pointer-events-none absolute bottom-0.5 right-1 text-[9px] font-bold opacity-55">
                        {'abcdefgh'[file]}
                      </span>
                    )}
                    {isInCheckSq && (
                      <span className="parlor-pulse-ring pointer-events-none absolute inset-1 rounded-full border-2 border-white" />
                    )}
                    {legalDest && !piece && (
                      <span className="parlor-pulse-ring h-3.5 w-3.5 rounded-full bg-amber-400/80 shadow-[0_0_10px_rgba(251,191,36,0.9)]" />
                    )}
                    {legalDest && piece && (
                      <span className="parlor-pulse-ring pointer-events-none absolute inset-1 rounded-full border-2 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.85)]" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fixed-height status & Wednesday commentary slot strictly BELOW board so squares never shift */}
          <div className="flex h-16 items-center justify-between gap-2 overflow-y-auto rounded-xl border border-[#45695a]/25 bg-[#45695a]/10 px-3 py-2 text-xs">
            {wednesdayThinking ? (
              <span className="font-semibold">Wednesday is studying the board…</span>
            ) : (
              <>
                <span className="line-clamp-2 font-medium">{g.wednesdayRemark}</span>
                <button
                  type="button"
                  onClick={() => speakUtterance({ text: g.wednesdayRemark, rate: 0.96, source: 'chess-parlor' })}
                  title="Hear Wednesday's remark"
                  className="shrink-0 rounded-full border border-current/20 p-1.5 hover:bg-black/5"
                >
                  <Volume2 size={13} />
                </button>
              </>
            )}
          </div>

          {coachEnabled && (
            <ChessCornerCoachCard status={g.status} movesCount={g.moveHistorySan.length} turnLabel={g.turn === 'w' ? 'White to Move' : 'Black to Move'} remark={g.wednesdayRemark} />
          )}

          {/* Promotion Modal Bar */}
          {pendingPromotion && (
            <div className={`flex flex-wrap items-center justify-center gap-2 rounded-xl border p-2.5 text-xs ${isDark ? 'border-amber-400/40 bg-[#1a2230] text-amber-100' : 'border-[#8c6d46] bg-[#f7eed7] text-[#263e37]'}`}>
              <span className="font-bold">Promote pawn to:</span>
              {pendingPromotion.map(m => (
                <button
                  key={m.promotion}
                  type="button"
                  onClick={() => executePlayerChessMove(m)}
                  className="rounded-lg bg-[#45695a] px-3 py-1.5 text-base font-bold text-white"
                >
                  <span className="inline-flex items-center gap-1"><StauntonVectorPiece64 type={m.promotion || 'q'} color={chessBundle.playerColor} className="h-6 w-6" /> {m.promotion?.toUpperCase()}</span>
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
              <div className="pt-1">
                <p className="mb-1 text-[10px] font-bold uppercase tracking-wider opacity-65">Board Craft</p>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { id: 'sage', label: 'Sage' },
                      { id: 'walnut', label: 'Walnut' },
                      { id: 'slate', label: 'Slate' },
                    ] as const
                  ).map(th => (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => {
                        playAppSound('tap');
                        setChessTheme(th.id);
                      }}
                      className={`rounded-lg border py-1.5 text-[11px] font-semibold ${
                        chessTheme === th.id ? 'border-[#45695a] bg-[#45695a] text-white' : 'border-current/20'
                      }`}
                    >
                      {th.label}
                    </button>
                  ))}
                </div>
              </div>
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
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCoachEnabled(c => !c)}
              className={`rounded-full border px-2.5 py-1.5 text-xs font-semibold transition ${
                coachEnabled
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-current/20 hover:bg-black/5'
              }`}
            >
              🎓 Coach: {coachEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => setClosetOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-current/25 px-3 py-1.5 text-xs font-semibold hover:bg-black/5"
            >
              <PanelRightOpen size={13} /> Definitions &amp; Missed
            </button>
          </div>
        }
      >
        <div className="mx-auto max-w-xl space-y-3">
          <Native64BitEngineStrip subsystem="64-BIT OFFLINE LEXICON" lookupMs={2.1} ramMb={39.6} compact />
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

          {coachEnabled && (
            <WordsKodreeProgressCard score={wordState.playerScore} foundCount={wordState.playerWords.length} totalPlayable={activeBank.playableWords.length} lastWord={wordState.playerWords.length ? (typeof wordState.playerWords[0] === 'string' ? wordState.playerWords[0] : (wordState.playerWords[0] as unknown as { word?: string })?.word) : undefined} />
          )}

          <div className="rounded-xl border border-current/15 bg-black/5 px-3 py-2 text-xs">
            {wordState.wednesdayRemark}
          </div>

          {/* Assembled Staging Box */}
          <div className="flex min-h-[60px] flex-wrap items-center justify-center gap-2 rounded-2xl border-2 border-amber-500/55 bg-gradient-to-b from-[#090d16] via-[#111726] to-[#171d2c] px-3 py-2.5 text-amber-100 shadow-[inset_0_4px_14px_rgba(0,0,0,0.8)]">
            {pickedTileIndices.length === 0 ? (
              <span className="font-mono text-xs text-amber-200/75">{t('tapTilesHint')} · 🏆 BEST: {wordBest.highScore} pts</span>
            ) : (
              pickedTileIndices.map(idx => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleToggleTile(idx)}
                  className="parlor-tile-pop parlor-ghost-transition relative flex h-10 w-10 items-center justify-center rounded-xl border border-amber-300 bg-gradient-to-b from-[#fffdf7] via-[#f7ebd2] to-[#e6cfa2] text-base font-black text-[#1d140c] shadow-[0_4px_0_#855726,0_6px_12px_rgba(0,0,0,0.55)] active:translate-y-0.5"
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
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-2xl border-2 border-amber-600/55 bg-gradient-to-b from-[#2c1d11] via-[#1d130b] to-[#110b06] p-3.5 shadow-[0_14px_30px_rgba(0,0,0,0.65)]">
            {wordState.rackOrder.map(letterIdx => {
              const ch = activeBank.letters[letterIdx];
              const used = pickedTileIndices.includes(letterIdx);
              return (
                <button
                  key={letterIdx}
                  type="button"
                  disabled={used}
                  onClick={() => handleToggleTile(letterIdx)}
                  className={`parlor-ghost-transition relative flex h-11 w-9 sm:h-12 sm:w-11 shrink-0 items-center justify-center rounded-xl border text-base sm:text-lg font-extrabold shadow ${
                    used
                      ? 'border-amber-900/40 bg-[#0d0906]/70 text-zinc-600 opacity-35 shadow-inner'
                      : 'border-amber-300/90 bg-gradient-to-b from-[#fffdf8] via-[#f8edd5] to-[#e5cba0] text-[#1c130a] shadow-[0_5px_0_#7d5224,0_8px_14px_rgba(0,0,0,0.55)] hover:-translate-y-0.5 active:translate-y-0.5'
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
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPoetryRhymeMeter(v => !v)}
              className={`rounded-full border px-2.5 py-1.5 text-xs font-semibold transition ${
                poetryRhymeMeter
                  ? 'border-[#8c6d46] bg-[#8c6d46] text-white'
                  : 'border-current/20 hover:bg-black/5'
              }`}
            >
              {poetryRhymeMeter ? 'Rhyme/Meter: ON' : 'Rhyme & Meter'}
            </button>
            <button
              type="button"
              onClick={() => setCoachEnabled(c => !c)}
              className={`rounded-full border px-2.5 py-1.5 text-xs font-semibold transition ${
                coachEnabled
                  ? 'border-emerald-500 bg-emerald-600 text-white'
                  : 'border-current/20 hover:bg-black/5'
              }`}
            >
              🎓 Coach: {coachEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => setClosetOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-current/25 px-3 py-1.5 text-xs font-semibold hover:bg-black/5"
            >
              <PanelRightOpen size={13} /> {t('stanzasAndSave')}
            </button>
          </div>
        }
      >
        <div className="mx-auto max-w-2xl space-y-3">
          <Native64BitEngineStrip subsystem={`POETRY PARLOR 64 · 🏆 ${poetryBest.highScore}/24 CLASSICS`} lookupMs={1.2} ramMb={35.4} compact />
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
              <button
                type="button"
                onClick={() => {
                  playAppSound('tap');
                  setPoetryAmbience(a => (a === 'none' ? 'campfire' : a === 'campfire' ? 'harp' : 'none'));
                }}
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 font-semibold ${
                  poetryAmbience !== 'none'
                    ? 'border-[#8c6d46] bg-[#8c6d46] text-white'
                    : 'border-current/20 hover:bg-black/5'
                }`}
              >
                <Sparkles size={12} />{' '}
                {poetryAmbience === 'none'
                  ? 'Room Tone: Off'
                  : poetryAmbience === 'campfire'
                    ? 'Fireside Hearth'
                    : 'Parlor Harp'}
              </button>
            </div>
            <button
              type="button"
              onClick={handleNextPoem}
              className="inline-flex items-center gap-1 rounded-full border border-[#45695a]/40 bg-[#45695a]/10 px-3 py-1.5 font-semibold"
            >
              <RefreshCw size={12} /> {t('nextPoem')}
            </button>
          </div>

          {coachEnabled && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/75 px-3 py-2 text-[11px] text-emerald-100">
              <strong className="text-emerald-300">🎓 Poetry Parlor Tip:</strong> Toggle <em>Rhyme &amp; Meter</em> to inspect line syllables and end-word echoes, then try the Missing-Word Stanza Challenge below!
            </div>
          )}

          {/* Poem Scroll Card */}
          <div className={`rounded-2xl border-2 p-5 shadow-[0_16px_36px_rgba(0,0,0,0.45)] ring-1 ${isDark ? 'border-amber-400/35 bg-[#151d29] ring-amber-400/15 text-slate-100' : 'surface-locked-ink border-amber-500/60 bg-[#fbf5e7] ring-amber-300/30 text-[#1f2f28]'} ${poetryAmbience !== 'none' ? 'parlor-hearth-glow' : ''}`}>
            <h4 className={`font-serif text-base font-bold ${isDark ? 'text-amber-100' : 'text-[#263e37]'}`}>{activePoem.title}</h4>
            <div className={`mb-3 text-xs font-medium ${isDark ? 'text-amber-300/85' : 'text-[#7a5837]'}`}>
              {activePoem.author} ({activePoem.year})
            </div>
            <div className="space-y-3 font-serif text-[14px] leading-relaxed">
              {activePoem.stanzas.map((stanza, idx) => (
                <div
                  key={idx}
                  className={`parlor-ghost-transition rounded-lg px-2.5 py-1.5 ${
                    activeStanzaIdx === idx + 1 ? 'bg-[#45695a]/15 ring-1 ring-[#45695a]/35' : ''
                  }`}
                >
                  {stanza.split('\n').map((line, lineIdx) => {
                    if (!poetryRhymeMeter) {
                      return <div key={lineIdx}>{line}</div>;
                    }
                    const cleanWords = line.trim().split(/\s+/);
                    const lastWord = cleanWords.pop() || '';
                    const syllables = Math.max(1, (line.toLowerCase().match(/[aeiouy]+/g) || []).length);
                    return (
                      <div key={lineIdx} className="flex items-baseline justify-between gap-2">
                        <span>
                          {cleanWords.join(' ')}{' '}
                          <span className="rounded bg-amber-500/25 px-1 font-bold text-[#614726]">
                            {lastWord}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-[10px] font-bold text-[#45695a]">
                          [{syllables} syl]
                        </span>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Missing-Word Stanza Challenge */}
          {(() => {
            const firstLine = (activePoem.stanzas[0] || '').split('\n')[0] || '';
            const words = firstLine.match(/[A-Za-z]{4,}/g) || [];
            const targetWord = words[words.length - 1] || words[0] || 'light';
            const distractors = ['shadow', 'anchor', 'harbor', 'lantern', 'silent', 'golden']
              .filter(d => d.toLowerCase() !== targetWord.toLowerCase())
              .slice(0, 3);
            const options = [targetWord, ...distractors].sort((a, b) => a.localeCompare(b));
            const maskedLine = firstLine.replace(new RegExp(`\\b${targetWord}\\b`), '________');
            return (
              <div className="space-y-2 rounded-2xl border border-[#8c6d46]/30 bg-[#8c6d46]/10 p-3.5 text-xs">
                <div className="font-bold text-[#5b4120]">Missing-Word Stanza Challenge</div>
                <p className="font-serif italic text-sm opacity-90">“{maskedLine}”</p>
                <div className="flex flex-wrap gap-1.5">
                  {options.map(opt => {
                    const picked = stanzaChallengePick === opt;
                    const isRight = opt.toLowerCase() === targetWord.toLowerCase();
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setStanzaChallengePick(opt);
                          playAppSound(isRight ? 'chime' : 'tap');
                        }}
                        className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
                          stanzaChallengePick
                            ? isRight
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : picked
                                ? 'border-rose-500 bg-rose-500/20 text-rose-700'
                                : 'border-current/15 opacity-70'
                            : isDark
                              ? 'border-white/15 bg-white/10 text-slate-100 hover:bg-white/20'
                              : 'border-[#8c6d46]/35 bg-white/80 text-[#263e37] hover:bg-white'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Interactive Spot the Turn Round */}
          <div className="space-y-2 rounded-2xl border border-[#45695a]/25 bg-[#45695a]/10 p-3.5 text-xs">
            <div className="font-bold">{t('spotTheTurn')}</div>
            <p className="font-medium opacity-90">{activePoem.turnQuestion}</p>
            <div className="space-y-1.5">
              {activePoem.choices.map((choice, idx) => {
                const isSelected = poetryState.selectedChoice === idx;
                const isCorrect = idx === activePoem.correctIndex;
                let btnStyle = isDark
                  ? 'border-white/15 bg-[#1a2230] text-slate-100 hover:bg-[#243043]'
                  : 'surface-locked-ink border-current/20 bg-white/90 text-[#1f2f28] hover:bg-white';
                if (poetryState.selectedChoice !== null) {
                  if (isCorrect) btnStyle = 'border-[#45695a] bg-[#45695a] text-white';
                  else if (isSelected) btnStyle = 'border-[#9e3f32] bg-[#9e3f32]/15 text-[#7a291f]';
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      playAppSound(idx === activePoem.correctIndex ? 'chime' : 'tap');
                      setPoetryState(prev => ({
                        ...prev,
                        selectedChoice: idx,
                        turnSolved: idx === activePoem.correctIndex || prev.turnSolved,
                      }));
                    }}
                    className={`parlor-ghost-transition flex w-full items-start gap-2 rounded-xl border px-3 py-2 text-left ${btnStyle}`}
                  >
                    <span className="font-bold">{String.fromCharCode(65 + idx)}.</span>
                    <span>{choice}</span>
                  </button>
                );
              })}
            </div>

            {poetryState.selectedChoice !== null && (
              <div className={`mt-2 rounded-xl border p-2.5 leading-relaxed ${isDark ? 'border-emerald-400/30 bg-[#12201b] text-slate-100' : 'surface-locked-ink border-[#45695a]/30 bg-white/90 text-[#1f2f28]'}`}>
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

  if (
    activeGame === 'classics' ||
    activeGame === 'mancala' ||
    activeGame === 'connect4' ||
    activeGame === 'checkers' ||
    activeGame === 'reversi' ||
    activeGame === 'tictactoe'
  ) {
    return (
      <ClassicBoardGamesSuite
        key={activeGame}
        initialGame={activeGame === 'classics' ? 'mancala' : activeGame}
        kindergartenFriendly={kidMode}
        onBack={() => switchParlorView('launcher')}
      />
    );
  }

  if (activeGame === 'battleship') {
    return (
      <BattleshipGame
        wing={kidMode ? 'KID' : 'PARLOR'}
        onBack={() => switchParlorView('launcher')}
      />
    );
  }

  if (activeGame === 'memory') {
    return <MemoryPulse64 onBack={() => switchParlorView('launcher')} wing={kidMode ? 'KID' : 'PARLOR'} />;
  }

  if (activeGame === 'arcade') {
    return (
      <div className="space-y-3 rounded-3xl border border-[#8c6d46]/35 bg-[#1b1410] p-3.5 text-amber-100 shadow-xl">
        <div className="flex items-center justify-between border-b border-amber-500/20 pb-2">
          <div>
            <div className="text-sm font-bold text-amber-300">Wednesday&apos;s 64-Bit Atari Cabinet</div>
            <div className="text-[11px] text-amber-200/70">
              {kidMode ? 'Kid Mode Wing' : 'Adult Parlor Wing'} · Isolated Scores · Zero-Touch Glass
            </div>
          </div>
          <button
            type="button"
            onClick={() => switchParlorView('launcher')}
            className="rounded-xl border border-amber-400/40 bg-amber-950/50 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-900/60"
          >
            Back to Parlor
          </button>
        </div>
        <KidGamesHub isDark wing={kidMode ? 'KID' : 'PARLOR'} />
      </div>
    );
  }

  // ======================== VIEW 4: THE PALM FOLIO ========================
  return (
    <PalmFolioTrilogy
      closetOpen={closetOpen}
      onSetClosetOpen={setClosetOpen}
      onBack={() => switchParlorView('launcher')}
    />
  );
}
export default WednesdayParlor;
