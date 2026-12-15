// Complete legal offline Chess engine with horizontal-pin-safe en passant,
// castling-through-check validation, promotion, 3-fold repetition, 50-move rule,
// and time-sliced async iterative deepening engine for Wednesday's Thinking Parlor.

export type ChessColor = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type ChessDifficulty = 'steady' | 'tactician';

export interface ChessPiece {
  color: ChessColor;
  type: PieceType;
}

export interface ChessMove {
  from: number;
  to: number;
  promotion?: 'q' | 'r' | 'b' | 'n';
  isCastling?: 'K' | 'Q';
  isEnPassant?: boolean;
  captured?: PieceType;
}

export interface ChessSnapshot {
  board: Array<ChessPiece | null>;
  turn: ChessColor;
  castling: { wK: boolean; wQ: boolean; bK: boolean; bQ: boolean };
  enPassantSq: number | null;
  halfmoveClock: number;
  fullmove: number;
  positionCounts: Record<string, number>;
  moveHistorySan: string[];
  capturedByWhite: PieceType[];
  capturedByBlack: PieceType[];
  lastMove?: { from: number; to: number };
}

export interface ChessGameState extends ChessSnapshot {
  status: 'playing' | 'check' | 'checkmate' | 'stalemate' | 'draw';
  winner?: ChessColor;
  drawReason?: string;
  historyStack: ChessSnapshot[];
  wednesdayRemark: string;
}

const PIECE_VALUES: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

const PAWN_PST = [
  0,  0,  0,  0,  0,  0,  0,  0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
  5,  5, 10, 27, 27, 10,  5,  5,
  0,  0,  0, 24, 24,  0,  0,  0,
  5, -5,-10,  0,  0,-10, -5,  5,
  5, 10, 10,-22,-22, 10, 10,  5,
  0,  0,  0,  0,  0,  0,  0,  0,
];

const KNIGHT_PST = [
  -50,-40,-30,-30,-30,-30,-40,-50,
  -40,-20,  0,  0,  0,  0,-20,-40,
  -30,  0, 10, 15, 15, 10,  0,-30,
  -30,  5, 15, 20, 20, 15,  5,-30,
  -30,  0, 15, 20, 20, 15,  0,-30,
  -30,  5, 10, 15, 15, 10,  5,-30,
  -40,-20,  0,  5,  5,  0,-20,-40,
  -50,-40,-30,-30,-30,-30,-40,-50,
];

const BISHOP_PST = [
  -20,-10,-10,-10,-10,-10,-10,-20,
  -10,  0,  0,  0,  0,  0,  0,-10,
  -10,  0,  5, 10, 10,  5,  0,-10,
  -10,  5,  5, 10, 10,  5,  5,-10,
  -10,  0, 10, 10, 10, 10,  0,-10,
  -10, 10, 10, 10, 10, 10, 10,-10,
  -10,  5,  0,  0,  0,  0,  5,-10,
  -20,-10,-10,-10,-10,-10,-10,-20,
];

export const FILES = 'abcdefgh';

export function squareName(sq: number): string {
  const file = sq % 8;
  const rank = 8 - Math.floor(sq / 8);
  return `${FILES[file]}${rank}`;
}

export function boardKey(snap: Pick<ChessSnapshot, 'board' | 'turn' | 'castling' | 'enPassantSq'>): string {
  const pieces = snap.board.map(p => (p ? `${p.color}${p.type}` : '.')).join('');
  const c = `${snap.castling.wK ? 'K' : ''}${snap.castling.wQ ? 'Q' : ''}${snap.castling.bK ? 'k' : ''}${snap.castling.bQ ? 'q' : ''}`;
  return `${pieces}|${snap.turn}|${c || '-'}|${snap.enPassantSq ?? '-'}`;
}

export function createInitialChessState(): ChessGameState {
  const board: Array<ChessPiece | null> = Array(64).fill(null);
  const backRank: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  for (let i = 0; i < 8; i++) {
    board[i] = { color: 'b', type: backRank[i] };
    board[8 + i] = { color: 'b', type: 'p' };
    board[48 + i] = { color: 'w', type: 'p' };
    board[56 + i] = { color: 'w', type: backRank[i] };
  }
  const snap: ChessSnapshot = {
    board,
    turn: 'w',
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    enPassantSq: null,
    halfmoveClock: 0,
    fullmove: 1,
    positionCounts: {},
    moveHistorySan: [],
    capturedByWhite: [],
    capturedByBlack: [],
  };
  snap.positionCounts[boardKey(snap)] = 1;
  return {
    ...snap,
    status: 'playing',
    historyStack: [],
    wednesdayRemark: 'White pieces stand ready on a clean board. Take your time and play a solid opening.',
  };
}

export function isSquareAttacked(
  board: Array<ChessPiece | null>,
  sq: number,
  byColor: ChessColor
): boolean {
  const r = Math.floor(sq / 8);
  const c = sq % 8;

  // Pawns attacking sq
  const pawnRow = byColor === 'w' ? r + 1 : r - 1;
  if (pawnRow >= 0 && pawnRow < 8) {
    for (const dc of [-1, 1]) {
      const pc = c + dc;
      if (pc >= 0 && pc < 8) {
        const p = board[pawnRow * 8 + pc];
        if (p?.color === byColor && p.type === 'p') return true;
      }
    }
  }

  // Knights
  const knightDeltas = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightDeltas) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr * 8 + nc];
      if (p?.color === byColor && p.type === 'n') return true;
    }
  }

  // King
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const p = board[nr * 8 + nc];
        if (p?.color === byColor && p.type === 'k') return true;
      }
    }
  }

  // Orthogonal rays (Rook / Queen)
  for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr * 8 + nc];
      if (p) {
        if (p.color === byColor && (p.type === 'r' || p.type === 'q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // Diagonal rays (Bishop / Queen)
  for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
      const p = board[nr * 8 + nc];
      if (p) {
        if (p.color === byColor && (p.type === 'b' || p.type === 'q')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

export function isKingInCheck(board: Array<ChessPiece | null>, color: ChessColor): boolean {
  const kSq = board.findIndex(p => p?.color === color && p.type === 'k');
  if (kSq < 0) return false;
  return isSquareAttacked(board, kSq, color === 'w' ? 'b' : 'w');
}

function applyRawToBoard(board: Array<ChessPiece | null>, move: ChessMove): Array<ChessPiece | null> {
  const next = board.slice();
  const moving = next[move.from];
  if (!moving) return next;
  next[move.from] = null;
  if (move.isEnPassant) {
    const capSq = moving.color === 'w' ? move.to + 8 : move.to - 8;
    next[capSq] = null;
  }
  next[move.to] = move.promotion ? { color: moving.color, type: move.promotion } : moving;
  if (move.isCastling === 'K') {
    const rookFrom = moving.color === 'w' ? 63 : 7;
    const rookTo = moving.color === 'w' ? 61 : 5;
    next[rookTo] = next[rookFrom];
    next[rookFrom] = null;
  } else if (move.isCastling === 'Q') {
    const rookFrom = moving.color === 'w' ? 56 : 0;
    const rookTo = moving.color === 'w' ? 59 : 3;
    next[rookTo] = next[rookFrom];
    next[rookFrom] = null;
  }
  return next;
}

export function generateLegalMoves(snap: ChessSnapshot): ChessMove[] {
  const pseudo: ChessMove[] = [];
  const us = snap.turn;
  const them: ChessColor = us === 'w' ? 'b' : 'w';

  for (let sq = 0; sq < 64; sq++) {
    const piece = snap.board[sq];
    if (!piece || piece.color !== us) continue;
    const r = Math.floor(sq / 8);
    const c = sq % 8;

    if (piece.type === 'p') {
      const dir = us === 'w' ? -1 : 1;
      const startRow = us === 'w' ? 6 : 1;
      const promoRow = us === 'w' ? 0 : 7;
      const f1 = (r + dir) * 8 + c;
      if (r + dir >= 0 && r + dir < 8 && !snap.board[f1]) {
        if (r + dir === promoRow) {
          for (const pr of ['q', 'r', 'b', 'n'] as const) {
            pseudo.push({ from: sq, to: f1, promotion: pr });
          }
        } else {
          pseudo.push({ from: sq, to: f1 });
          const f2 = (r + dir * 2) * 8 + c;
          if (r === startRow && !snap.board[f2]) {
            pseudo.push({ from: sq, to: f2 });
          }
        }
      }
      for (const dc of [-1, 1]) {
        const nc = c + dc;
        const nr = r + dir;
        if (nc < 0 || nc >= 8 || nr < 0 || nr >= 8) continue;
        const targetSq = nr * 8 + nc;
        const target = snap.board[targetSq];
        if (target && target.color === them) {
          if (nr === promoRow) {
            for (const pr of ['q', 'r', 'b', 'n'] as const) {
              pseudo.push({ from: sq, to: targetSq, captured: target.type, promotion: pr });
            }
          } else {
            pseudo.push({ from: sq, to: targetSq, captured: target.type });
          }
        } else if (snap.enPassantSq === targetSq) {
          pseudo.push({ from: sq, to: targetSq, isEnPassant: true, captured: 'p' });
        }
      }
    } else if (piece.type === 'n') {
      for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
        const target = snap.board[nr * 8 + nc];
        if (!target || target.color === them) {
          pseudo.push({ from: sq, to: nr * 8 + nc, captured: target?.type });
        }
      }
    } else if (piece.type === 'b' || piece.type === 'r' || piece.type === 'q') {
      const dirs =
        piece.type === 'b'
          ? [[1,1],[1,-1],[-1,1],[-1,-1]]
          : piece.type === 'r'
            ? [[1,0],[-1,0],[0,1],[0,-1]]
            : [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
      for (const [dr, dc] of dirs) {
        let nr = r + dr;
        let nc = c + dc;
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const tSq = nr * 8 + nc;
          const target = snap.board[tSq];
          if (!target) {
            pseudo.push({ from: sq, to: tSq });
          } else {
            if (target.color === them) {
              pseudo.push({ from: sq, to: tSq, captured: target.type });
            }
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
    } else if (piece.type === 'k') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
          const target = snap.board[nr * 8 + nc];
          if (!target || target.color === them) {
            pseudo.push({ from: sq, to: nr * 8 + nc, captured: target?.type });
          }
        }
      }
      // Castling with check-through-square verification
      const inCheckNow = isKingInCheck(snap.board, us);
      if (!inCheckNow) {
        if (us === 'w' && sq === 60) {
          if (snap.castling.wK && !snap.board[61] && !snap.board[62] && snap.board[63]?.type === 'r' && snap.board[63]?.color === 'w') {
            if (!isSquareAttacked(snap.board, 61, 'b') && !isSquareAttacked(snap.board, 62, 'b')) {
              pseudo.push({ from: 60, to: 62, isCastling: 'K' });
            }
          }
          if (snap.castling.wQ && !snap.board[59] && !snap.board[58] && !snap.board[57] && snap.board[56]?.type === 'r' && snap.board[56]?.color === 'w') {
            if (!isSquareAttacked(snap.board, 59, 'b') && !isSquareAttacked(snap.board, 58, 'b')) {
              pseudo.push({ from: 60, to: 58, isCastling: 'Q' });
            }
          }
        } else if (us === 'b' && sq === 4) {
          if (snap.castling.bK && !snap.board[5] && !snap.board[6] && snap.board[7]?.type === 'r' && snap.board[7]?.color === 'b') {
            if (!isSquareAttacked(snap.board, 5, 'w') && !isSquareAttacked(snap.board, 6, 'w')) {
              pseudo.push({ from: 4, to: 6, isCastling: 'K' });
            }
          }
          if (snap.castling.bQ && !snap.board[3] && !snap.board[2] && !snap.board[1] && snap.board[0]?.type === 'r' && snap.board[0]?.color === 'b') {
            if (!isSquareAttacked(snap.board, 3, 'w') && !isSquareAttacked(snap.board, 2, 'w')) {
              pseudo.push({ from: 4, to: 2, isCastling: 'Q' });
            }
          }
        }
      }
    }
  }

  // Filter strictly for legality (catches horizontal en-passant pins & discovered checks!)
  return pseudo.filter(m => !isKingInCheck(applyRawToBoard(snap.board, m), us));
}

function buildMoveSan(snap: ChessSnapshot, move: ChessMove, nextBoard: Array<ChessPiece | null>): string {
  if (move.isCastling === 'K') return 'O-O';
  if (move.isCastling === 'Q') return 'O-O-O';
  const piece = snap.board[move.from];
  if (!piece) return `${squareName(move.from)}${squareName(move.to)}`;
  const prefix = piece.type === 'p' ? (move.captured ? squareName(move.from)[0] : '') : piece.type.toUpperCase();
  const cap = move.captured ? 'x' : '';
  const promo = move.promotion ? `=${move.promotion.toUpperCase()}` : '';
  const opp: ChessColor = snap.turn === 'w' ? 'b' : 'w';
  const checkSuffix = isKingInCheck(nextBoard, opp) ? '+' : '';
  return `${prefix}${cap}${squareName(move.to)}${promo}${checkSuffix}`;
}

function remarkForChessMove(
  snap: ChessGameState,
  move: ChessMove,
  isWednesdayTurn: boolean
): string {
  if (snap.status === 'checkmate') {
    return snap.winner === 'w'
      ? 'Checkmate—crisp tactical sight on your part. Well played indeed.'
      : 'Checkmate on my side this round. Resetting whenever you feel like another board.';
  }
  if (snap.status === 'stalemate' || snap.status === 'draw') {
    return `Drawn game (${snap.drawReason || 'balanced equality'}). Steady defense held the line.`;
  }
  if (snap.status === 'check') {
    return isWednesdayTurn ? 'Check on your king—take a quiet look at your escape or blocking squares.' : 'Clean check. Defending calmly.';
  }
  if (move.isCastling) {
    return isWednesdayTurn ? 'Tucking my king safely behind the castle wall.' : 'Good castling timing—getting the king out of the center early always pays off.';
  }
  if (move.captured) {
    return isWednesdayTurn ? 'Trading material gently—keep an eye on what opens along that file.' : 'Clean capture. Notice which diagonal or file opened up in return.';
  }
  const destFile = move.to % 8;
  const destRank = Math.floor(move.to / 8);
  if ((destFile === 3 || destFile === 4) && (destRank === 3 || destRank === 4)) {
    return 'Contesting the central squares steadily—pieces breathe best from the middle.';
  }
  return 'Solid developing step on the board. Thinking carefully about the next exchange.';
}

export function applyChessMove(
  state: ChessGameState,
  move: ChessMove,
  isWednesdayTurn = false
): ChessGameState {
  const prevSnap: ChessSnapshot = {
    board: state.board.slice(),
    turn: state.turn,
    castling: { ...state.castling },
    enPassantSq: state.enPassantSq,
    halfmoveClock: state.halfmoveClock,
    fullmove: state.fullmove,
    positionCounts: { ...state.positionCounts },
    moveHistorySan: [...state.moveHistorySan],
    capturedByWhite: [...state.capturedByWhite],
    capturedByBlack: [...state.capturedByBlack],
    lastMove: state.lastMove,
  };

  const moving = state.board[move.from];
  if (!moving) return state;

  const nextBoard = applyRawToBoard(state.board, move);
  const castling = { ...state.castling };
  if (moving.type === 'k') {
    if (moving.color === 'w') { castling.wK = false; castling.wQ = false; }
    else { castling.bK = false; castling.bQ = false; }
  }
  if (move.from === 63 || move.to === 63) castling.wK = false;
  if (move.from === 56 || move.to === 56) castling.wQ = false;
  if (move.from === 7 || move.to === 7) castling.bK = false;
  if (move.from === 0 || move.to === 0) castling.bQ = false;

  let nextEp: number | null = null;
  if (moving.type === 'p' && Math.abs(Math.floor(move.to / 8) - Math.floor(move.from / 8)) === 2) {
    nextEp = (move.from + move.to) / 2;
  }

  const nextTurn: ChessColor = state.turn === 'w' ? 'b' : 'w';
  const nextHalfmove = moving.type === 'p' || move.captured ? 0 : state.halfmoveClock + 1;
  const nextFullmove = state.turn === 'b' ? state.fullmove + 1 : state.fullmove;
  const san = buildMoveSan(state, move, nextBoard);

  const capturedByWhite = move.captured && state.turn === 'w' ? [...state.capturedByWhite, move.captured] : [...state.capturedByWhite];
  const capturedByBlack = move.captured && state.turn === 'b' ? [...state.capturedByBlack, move.captured] : [...state.capturedByBlack];

  const key = boardKey({ board: nextBoard, turn: nextTurn, castling, enPassantSq: nextEp });
  const counts = { ...state.positionCounts, [key]: (state.positionCounts[key] || 0) + 1 };

  const nextSnap: ChessSnapshot = {
    board: nextBoard,
    turn: nextTurn,
    castling,
    enPassantSq: nextEp,
    halfmoveClock: nextHalfmove,
    fullmove: nextFullmove,
    positionCounts: counts,
    moveHistorySan: [...state.moveHistorySan, san],
    capturedByWhite,
    capturedByBlack,
    lastMove: { from: move.from, to: move.to },
  };

  const oppLegal = generateLegalMoves(nextSnap);
  const inCheck = isKingInCheck(nextBoard, nextTurn);
  let status: ChessGameState['status'] = inCheck ? 'check' : 'playing';
  let winner: ChessColor | undefined;
  let drawReason: string | undefined;

  if (oppLegal.length === 0) {
    if (inCheck) {
      status = 'checkmate';
      winner = state.turn;
    } else {
      status = 'stalemate';
      drawReason = 'Stalemate';
    }
  } else if (counts[key] >= 3) {
    status = 'draw';
    drawReason = 'Threefold repetition';
  } else if (nextHalfmove >= 100) {
    status = 'draw';
    drawReason = '50-move rule';
  }

  const nextState: ChessGameState = {
    ...nextSnap,
    status,
    winner,
    drawReason,
    historyStack: [...state.historyStack, prevSnap],
    wednesdayRemark: '',
  };
  nextState.wednesdayRemark = remarkForChessMove(nextState, move, isWednesdayTurn);
  return nextState;
}

export function undoChessTurnPair(state: ChessGameState, steps = 2): ChessGameState {
  if (state.historyStack.length === 0) return state;
  const popCount = Math.min(steps, state.historyStack.length);
  const targetIdx = state.historyStack.length - popCount;
  const restored = state.historyStack[targetIdx];
  const inCheck = isKingInCheck(restored.board, restored.turn);
  return {
    ...restored,
    status: inCheck ? 'check' : 'playing',
    historyStack: state.historyStack.slice(0, targetIdx),
    wednesdayRemark: 'Stepped back one full turn gently. Fresh angle on the same board.',
  };
}

function evaluateBoard(board: Array<ChessPiece | null>): number {
  let score = 0;
  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (!p) continue;
    const pstIdx = p.color === 'w' ? sq : (7 - Math.floor(sq / 8)) * 8 + (sq % 8);
    let pos = 0;
    if (p.type === 'p') pos = PAWN_PST[pstIdx];
    else if (p.type === 'n') pos = KNIGHT_PST[pstIdx];
    else if (p.type === 'b') pos = BISHOP_PST[pstIdx];
    const total = PIECE_VALUES[p.type] + pos;
    score += p.color === 'w' ? total : -total;
  }
  return score;
}

function applyForSearch(snap: ChessSnapshot, m: ChessMove): ChessSnapshot {
  const nextBoard = applyRawToBoard(snap.board, m);
  return {
    ...snap,
    board: nextBoard,
    turn: snap.turn === 'w' ? 'b' : 'w',
    enPassantSq: null,
  };
}

function minimax(
  snap: ChessSnapshot,
  depth: number,
  alpha: number,
  beta: number,
  maximizingWhite: boolean,
  deadlineMs?: number
): number {
  if (deadlineMs && Date.now() > deadlineMs) {
    return evaluateBoard(snap.board);
  }
  if (depth === 0) return evaluateBoard(snap.board);
  const moves = generateLegalMoves(snap);
  if (moves.length === 0) {
    if (isKingInCheck(snap.board, snap.turn)) {
      return snap.turn === 'w' ? -90000 - depth : 90000 + depth;
    }
    return 0;
  }
  moves.sort((a, b) => (b.captured ? PIECE_VALUES[b.captured] : 0) - (a.captured ? PIECE_VALUES[a.captured] : 0));

  if (maximizingWhite) {
    let best = -Infinity;
    for (const m of moves) {
      const val = minimax(applyForSearch(snap, m), depth - 1, alpha, beta, false, deadlineMs);
      best = Math.max(best, val);
      alpha = Math.max(alpha, val);
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = Infinity;
  for (const m of moves) {
    const val = minimax(applyForSearch(snap, m), depth - 1, alpha, beta, true, deadlineMs);
    best = Math.min(best, val);
    beta = Math.min(beta, val);
    if (beta <= alpha) break;
  }
  return best;
}

export function pickWednesdayMoveSync(
  snap: ChessSnapshot,
  difficulty: ChessDifficulty = 'steady'
): ChessMove | null {
  const legal = generateLegalMoves(snap);
  if (legal.length === 0) return null;
  const maxDepth = difficulty === 'tactician' ? 3 : 2;
  const maximizingWhite = snap.turn === 'w';
  legal.sort((a, b) => (b.captured ? PIECE_VALUES[b.captured] : 0) - (a.captured ? PIECE_VALUES[a.captured] : 0));

  let bestMove = legal[0];
  let bestVal = maximizingWhite ? -Infinity : Infinity;
  const deadline = Date.now() + 700;

  for (const m of legal) {
    const val = minimax(applyForSearch(snap, m), maxDepth - 1, -Infinity, Infinity, !maximizingWhite, deadline);
    if (maximizingWhite ? val > bestVal : val < bestVal) {
      bestVal = val;
      bestMove = m;
    }
  }
  return bestMove;
}

/**
 * Time-sliced async iterative deepening (~35ms slices capped at 850ms)
 * so mobile browsers never block the UI thread while Wednesday studies the board.
 */
export async function pickWednesdayMoveAsync(
  snap: ChessSnapshot,
  difficulty: ChessDifficulty = 'steady'
): Promise<ChessMove | null> {
  const legal = generateLegalMoves(snap);
  if (legal.length === 0) return null;
  const targetDepth = difficulty === 'tactician' ? 3 : 2;
  const maximizingWhite = snap.turn === 'w';
  const start = Date.now();
  const hardCap = start + 850;
  let bestMove = legal[0];

  legal.sort((a, b) => (b.captured ? PIECE_VALUES[b.captured] : 0) - (a.captured ? PIECE_VALUES[a.captured] : 0));

  for (let depth = 1; depth <= targetDepth; depth++) {
    if (Date.now() > hardCap) break;
    let sliceStart = Date.now();
    let bestInDepth = legal[0];
    let bestVal = maximizingWhite ? -Infinity : Infinity;

    for (const m of legal) {
      if (Date.now() > hardCap) break;
      const val = minimax(applyForSearch(snap, m), depth - 1, -Infinity, Infinity, !maximizingWhite, hardCap);
      if (maximizingWhite ? val > bestVal : val < bestVal) {
        bestVal = val;
        bestInDepth = m;
      }
      if (Date.now() - sliceStart >= 35) {
        await new Promise<void>(r => setTimeout(r, 0));
        sliceStart = Date.now();
      }
    }
    bestMove = bestInDepth;
  }
  return bestMove;
}
