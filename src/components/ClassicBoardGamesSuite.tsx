// src/components/ClassicBoardGamesSuite.tsx — Mark VII.2: 5 Classic Offline Board Games Suite
// 100% deterministic on-device engines (Minimax / Alpha-Beta / Positional Heuristics). Zero AI/LLM calls.

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, RotateCcw, Sparkles, Trophy, Users } from 'lucide-react';
import { playAppSound } from '../lib/sound-fx';

export type ClassicBoardGameId = 'mancala' | 'connect4' | 'checkers' | 'reversi' | 'tictactoe';
export type CpuDifficulty = 'easy' | 'medium' | 'hard';
export type OpponentMode = 'cpu' | 'pvp';

export interface ClassicBoardGamesSuiteProps {
  initialGame?: ClassicBoardGameId;
  allowedGames?: ClassicBoardGameId[];
  kindergartenFriendly?: boolean;
  onBack?: () => void;
}

const ALL_GAMES: ReadonlyArray<{ id: ClassicBoardGameId; label: string; badge: string }> = [
  { id: 'mancala', label: 'Mancala', badge: 'Kalah Seeds' },
  { id: 'connect4', label: 'Connect Four', badge: '7×6 Drop' },
  { id: 'checkers', label: 'Checkers', badge: '8×8 Draughts' },
  { id: 'reversi', label: 'Reversi', badge: 'Othello 8×8' },
  { id: 'tictactoe', label: 'Tic-Tac-Toe', badge: '3×3 & 4×4' },
];

// ============================================================================
// 1. MANCALA (KALAH) PURE ENGINE
// Indices 0..5 = P1 pits (bottom L->R), 6 = P1 Store
// Indices 7..12 = P2 pits (top R->L), 13 = P2 Store
// ============================================================================
interface MancalaState {
  pits: number[];
  turn: 1 | 2;
  winner: 0 | 1 | 2 | 'draw';
  notice: string;
  lastPit: number | null;
}

function createMancalaState(): MancalaState {
  return {
    pits: [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0],
    turn: 1,
    winner: 0,
    notice: 'Your turn — tap any pit on your bottom row.',
    lastPit: null,
  };
}

function getMancalaLegalPits(pits: number[], player: 1 | 2): number[] {
  const start = player === 1 ? 0 : 7;
  const res: number[] = [];
  for (let i = start; i < start + 6; i++) {
    if (pits[i] > 0) res.push(i);
  }
  return res;
}

function stepMancala(state: MancalaState, pitIdx: number, opponentMode: OpponentMode): MancalaState {
  if (state.winner !== 0) return state;
  const isP1 = state.turn === 1;
  if (isP1 && (pitIdx < 0 || pitIdx > 5)) return state;
  if (!isP1 && (pitIdx < 7 || pitIdx > 12)) return state;
  if (state.pits[pitIdx] === 0) return state;

  const next = [...state.pits];
  let seeds = next[pitIdx];
  next[pitIdx] = 0;

  const ownStore = isP1 ? 6 : 13;
  const oppStore = isP1 ? 13 : 6;
  let idx = pitIdx;

  while (seeds > 0) {
    idx = (idx + 1) % 14;
    if (idx === oppStore) continue;
    next[idx] += 1;
    seeds -= 1;
  }

  let extraTurn = false;
  let captured = 0;

  if (idx === ownStore) {
    extraTurn = true;
  } else {
    const landedOwnSide = isP1 ? idx >= 0 && idx <= 5 : idx >= 7 && idx <= 12;
    if (landedOwnSide && next[idx] === 1) {
      const oppIdx = 12 - idx;
      if (next[oppIdx] > 0) {
        captured = next[oppIdx] + 1;
        next[ownStore] += captured;
        next[oppIdx] = 0;
        next[idx] = 0;
      }
    }
  }

  // End-of-game sweep check
  const p1Sum = next.slice(0, 6).reduce((a, b) => a + b, 0);
  const p2Sum = next.slice(7, 13).reduce((a, b) => a + b, 0);
  let winner: 0 | 1 | 2 | 'draw' = 0;
  let nextTurn: 1 | 2 = extraTurn ? state.turn : state.turn === 1 ? 2 : 1;

  if (p1Sum === 0 || p2Sum === 0) {
    next[6] += p1Sum;
    next[13] += p2Sum;
    for (let i = 0; i < 6; i++) next[i] = 0;
    for (let i = 7; i < 13; i++) next[i] = 0;
    winner = next[6] > next[13] ? 1 : next[13] > next[6] ? 2 : 'draw';
  }

  const actor = state.turn === 1 ? 'Player 1' : opponentMode === 'cpu' ? 'CPU' : 'Player 2';
  let notice = '';
  if (winner !== 0) {
    notice =
      winner === 'draw'
        ? `Draw game! Both stores finished at ${next[6]}.`
        : winner === 1
          ? `Player 1 wins ${next[6]} to ${next[13]}!`
          : `${opponentMode === 'cpu' ? 'CPU' : 'Player 2'} wins ${next[13]} to ${next[6]}!`;
  } else if (extraTurn) {
    notice = `Extra Turn! ${actor}'s last seed landed in the store.`;
  } else if (captured > 0) {
    notice = `${actor} captured ${captured} seeds across the board!`;
  } else {
    const up = nextTurn === 1 ? 'Player 1' : opponentMode === 'cpu' ? 'CPU' : 'Player 2';
    notice = `${up}'s turn.`;
  }

  return { pits: next, turn: nextTurn, winner, notice, lastPit: pitIdx };
}

function mancalaMinimax(state: MancalaState, depth: number, alpha: number, beta: number, maximizingP2: boolean): number {
  if (depth === 0 || state.winner !== 0) {
    return (state.pits[13] - state.pits[6]) * 4 + (maximizingP2 ? 1 : -1);
  }
  const legal = getMancalaLegalPits(state.pits, state.turn);
  if (legal.length === 0) return (state.pits[13] - state.pits[6]) * 4;

  if (state.turn === 2) {
    let best = -Infinity;
    for (const pit of legal) {
      const nxt = stepMancala(state, pit, 'cpu');
      const score = mancalaMinimax(nxt, depth - 1, alpha, beta, nxt.turn === 2);
      best = Math.max(best, score);
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const pit of legal) {
      const nxt = stepMancala(state, pit, 'cpu');
      const score = mancalaMinimax(nxt, depth - 1, alpha, beta, nxt.turn === 2);
      best = Math.min(best, score);
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }
}

function pickMancalaCpuPit(state: MancalaState, diff: CpuDifficulty): number | null {
  const legal = getMancalaLegalPits(state.pits, 2);
  if (legal.length === 0) return null;
  if (diff === 'easy') {
    return legal[Math.floor(Math.random() * legal.length)];
  }
  if (diff === 'medium') {
    let bestPit = legal[0];
    let bestScore = -Infinity;
    for (const pit of legal) {
      const nxt = stepMancala(state, pit, 'cpu');
      const score = (nxt.pits[13] - state.pits[13]) * 2 + (nxt.turn === 2 ? 5 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestPit = pit;
      }
    }
    return bestPit;
  }
  let bestPit = legal[0];
  let bestVal = -Infinity;
  for (const pit of legal) {
    const nxt = stepMancala(state, pit, 'cpu');
    const val = mancalaMinimax(nxt, 3, -Infinity, Infinity, nxt.turn === 2);
    if (val > bestVal) {
      bestVal = val;
      bestPit = pit;
    }
  }
  return bestPit;
}

// ============================================================================
// 2. CONNECT FOUR PURE ENGINE (6 rows x 7 cols)
// ============================================================================
interface Connect4State {
  board: number[][]; // 0 empty, 1 P1, 2 P2/CPU
  turn: 1 | 2;
  winner: 0 | 1 | 2 | 'draw';
  winCells: Array<[number, number]>;
}

function createConnect4State(): Connect4State {
  return {
    board: Array.from({ length: 6 }, () => Array<number>(7).fill(0)),
    turn: 1,
    winner: 0,
    winCells: [],
  };
}

function findConnect4Row(board: number[][], col: number): number {
  for (let r = 5; r >= 0; r--) {
    if (board[r][col] === 0) return r;
  }
  return -1;
}

function checkConnect4Win(board: number[][]): { winner: 0 | 1 | 2 | 'draw'; cells: Array<[number, number]> } {
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 7; c++) {
      const p = board[r][c];
      if (p === 0) continue;
      for (const [dr, dc] of dirs) {
        const cells: Array<[number, number]> = [[r, c]];
        for (let k = 1; k < 4; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= 6 || nc < 0 || nc >= 7 || board[nr][nc] !== p) break;
          cells.push([nr, nc]);
        }
        if (cells.length === 4) return { winner: p as 1 | 2, cells };
      }
    }
  }
  const full = board[0].every(v => v !== 0);
  return { winner: full ? 'draw' : 0, cells: [] };
}

function scoreConnect4Window(w: number[]): number {
  const cpu = w.filter(v => v === 2).length;
  const p1 = w.filter(v => v === 1).length;
  const empty = w.filter(v => v === 0).length;
  if (cpu === 4) return 10000;
  if (p1 === 4) return -10000;
  let s = 0;
  if (cpu === 3 && empty === 1) s += 20;
  else if (cpu === 2 && empty === 2) s += 4;
  if (p1 === 3 && empty === 1) s -= 28;
  else if (p1 === 2 && empty === 2) s -= 3;
  return s;
}

function evaluateConnect4Board(board: number[][]): number {
  let score = 0;
  for (let r = 0; r < 6; r++) {
    if (board[r][3] === 2) score += 6;
    if (board[r][3] === 1) score -= 6;
  }
  // Horizontal, Vertical, Diagonals
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 4; c++) score += scoreConnect4Window([board[r][c], board[r][c + 1], board[r][c + 2], board[r][c + 3]]);
  }
  for (let c = 0; c < 7; c++) {
    for (let r = 0; r < 3; r++) score += scoreConnect4Window([board[r][c], board[r + 1][c], board[r + 2][c], board[r + 3][c]]);
  }
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      score += scoreConnect4Window([board[r][c], board[r + 1][c + 1], board[r + 2][c + 2], board[r + 3][c + 3]]);
      score += scoreConnect4Window([board[r + 3][c], board[r + 2][c + 1], board[r + 1][c + 2], board[r][c + 3]]);
    }
  }
  return score;
}

function connect4Minimax(board: number[][], depth: number, alpha: number, beta: number, maximizing: boolean): number {
  const res = checkConnect4Win(board);
  if (res.winner === 2) return 100000 + depth * 10;
  if (res.winner === 1) return -100000 - depth * 10;
  if (res.winner === 'draw' || depth === 0) return evaluateConnect4Board(board);

  const order = [3, 2, 4, 1, 5, 0, 6].filter(c => findConnect4Row(board, c) !== -1);
  if (maximizing) {
    let best = -Infinity;
    for (const c of order) {
      const r = findConnect4Row(board, c);
      board[r][c] = 2;
      best = Math.max(best, connect4Minimax(board, depth - 1, alpha, beta, false));
      board[r][c] = 0;
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const c of order) {
      const r = findConnect4Row(board, c);
      board[r][c] = 1;
      best = Math.min(best, connect4Minimax(board, depth - 1, alpha, beta, true));
      board[r][c] = 0;
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }
}

function pickConnect4CpuCol(board: number[][], diff: CpuDifficulty): number | null {
  const valid = [3, 2, 4, 1, 5, 0, 6].filter(c => findConnect4Row(board, c) !== -1);
  if (valid.length === 0) return null;

  // Immediate win check (Medium & Hard)
  if (diff !== 'easy') {
    for (const c of valid) {
      const r = findConnect4Row(board, c);
      board[r][c] = 2;
      const win = checkConnect4Win(board).winner === 2;
      board[r][c] = 0;
      if (win) return c;
    }
    // Immediate block check
    for (const c of valid) {
      const r = findConnect4Row(board, c);
      board[r][c] = 1;
      const block = checkConnect4Win(board).winner === 1;
      board[r][c] = 0;
      if (block) return c;
    }
  }

  if (diff === 'easy') {
    if (Math.random() < 0.3) {
      for (const c of valid) {
        const r = findConnect4Row(board, c);
        board[r][c] = 1;
        const block = checkConnect4Win(board).winner === 1;
        board[r][c] = 0;
        if (block) return c;
      }
    }
    return valid[Math.floor(Math.random() * valid.length)];
  }

  if (diff === 'medium') {
    return valid[0];
  }

  let bestCol = valid[0];
  let bestVal = -Infinity;
  const clone = board.map(row => [...row]);
  for (const c of valid) {
    const r = findConnect4Row(clone, c);
    clone[r][c] = 2;
    const val = connect4Minimax(clone, 3, -Infinity, Infinity, false);
    clone[r][c] = 0;
    if (val > bestVal) {
      bestVal = val;
      bestCol = c;
    }
  }
  return bestCol;
}

// ============================================================================
// 3. CHECKERS (DRAUGHTS 8x8) PURE ENGINE
// ============================================================================
type CheckerPiece = { player: 1 | 2; king: boolean } | null;

interface CheckerMove {
  fromR: number;
  fromC: number;
  toR: number;
  toC: number;
  captured: [number, number] | null;
}

interface CheckersState {
  board: CheckerPiece[][];
  turn: 1 | 2;
  lockedJumpPiece: [number, number] | null;
  winner: 0 | 1 | 2;
  notice: string;
}

function createCheckersState(): CheckersState {
  const board: CheckerPiece[][] = Array.from({ length: 8 }, () => Array<CheckerPiece>(8).fill(null));
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        if (r < 3) board[r][c] = { player: 2, king: false };
        else if (r > 4) board[r][c] = { player: 1, king: false };
      }
    }
  }
  return {
    board,
    turn: 1,
    lockedJumpPiece: null,
    winner: 0,
    notice: 'Player 1 (Emerald) to move.',
  };
}

function getPieceMoves(board: CheckerPiece[][], r: number, c: number): { jumps: CheckerMove[]; steps: CheckerMove[] } {
  const pc = board[r][c];
  if (!pc) return { jumps: [], steps: [] };
  const dirs = pc.king
    ? [-1, 1]
    : pc.player === 1
      ? [-1]
      : [1];
  const jumps: CheckerMove[] = [];
  const steps: CheckerMove[] = [];

  for (const dr of dirs) {
    for (const dc of [-1, 1]) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
      if (board[nr][nc] === null) {
        steps.push({ fromR: r, fromC: c, toR: nr, toC: nc, captured: null });
      } else if (board[nr][nc]?.player !== pc.player) {
        const jr = nr + dr;
        const jc = nc + dc;
        if (jr >= 0 && jr < 8 && jc >= 0 && jc < 8 && board[jr][jc] === null) {
          jumps.push({ fromR: r, fromC: c, toR: jr, toC: jc, captured: [nr, nc] });
        }
      }
    }
  }
  return { jumps, steps };
}

function getAllCheckersLegalMoves(state: CheckersState): CheckerMove[] {
  if (state.winner !== 0) return [];
  if (state.lockedJumpPiece) {
    const [lr, lc] = state.lockedJumpPiece;
    return getPieceMoves(state.board, lr, lc).jumps;
  }
  const allJumps: CheckerMove[] = [];
  const allSteps: CheckerMove[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (state.board[r][c]?.player === state.turn) {
        const { jumps, steps } = getPieceMoves(state.board, r, c);
        allJumps.push(...jumps);
        allSteps.push(...steps);
      }
    }
  }
  // Mandatory jumps rule!
  return allJumps.length > 0 ? allJumps : allSteps;
}

function stepCheckersMove(state: CheckersState, mv: CheckerMove, opponentMode: OpponentMode): CheckersState {
  const nextBoard = state.board.map(row => row.map(cell => (cell ? { ...cell } : null)));
  const piece = nextBoard[mv.fromR][mv.fromC];
  if (!piece) return state;

  nextBoard[mv.fromR][mv.fromC] = null;
  if (mv.captured) {
    nextBoard[mv.captured[0]][mv.captured[1]] = null;
  }

  let crownedNow = false;
  if (!piece.king && ((piece.player === 1 && mv.toR === 0) || (piece.player === 2 && mv.toR === 7))) {
    piece.king = true;
    crownedNow = true;
  }
  nextBoard[mv.toR][mv.toC] = piece;

  // Check multi-jump continuation if a capture occurred and piece wasn't just crowned
  if (mv.captured && !crownedNow) {
    const followJumps = getPieceMoves(nextBoard, mv.toR, mv.toC).jumps;
    if (followJumps.length > 0) {
      return {
        board: nextBoard,
        turn: state.turn,
        lockedJumpPiece: [mv.toR, mv.toC],
        winner: 0,
        notice: 'Multi-jump chain! Continue jumping with this piece.',
      };
    }
  }

  const nextTurn: 1 | 2 = state.turn === 1 ? 2 : 1;
  const candidate: CheckersState = {
    board: nextBoard,
    turn: nextTurn,
    lockedJumpPiece: null,
    winner: 0,
    notice: '',
  };

  const oppMoves = getAllCheckersLegalMoves(candidate);
  if (oppMoves.length === 0) {
    const winName = state.turn === 1 ? 'Player 1 (Emerald)' : opponentMode === 'cpu' ? 'CPU (Amber)' : 'Player 2 (Amber)';
    return {
      ...candidate,
      winner: state.turn,
      notice: `${winName} wins!`,
    };
  }

  const nextLabel = nextTurn === 1 ? 'Player 1 (Emerald)' : opponentMode === 'cpu' ? 'CPU (Amber)' : 'Player 2 (Amber)';
  const hasJump = oppMoves.some(m => m.captured !== null);
  return {
    ...candidate,
    notice: `${nextLabel}'s turn${hasJump ? ' (Mandatory jump available!)' : '.'}`,
  };
}

function evaluateCheckersBoard(board: CheckerPiece[][]): number {
  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const centerBonus = c >= 2 && c <= 5 && r >= 2 && r <= 5 ? 0.35 : 0;
      const val = (p.king ? 3.4 : 1.0 + (p.player === 2 ? r * 0.06 : (7 - r) * 0.06)) + centerBonus;
      score += p.player === 2 ? val : -val;
    }
  }
  return score;
}

function checkersMinimax(state: CheckersState, depth: number, alpha: number, beta: number): number {
  if (state.winner === 2) return 1000 + depth;
  if (state.winner === 1) return -1000 - depth;
  if (depth === 0) return evaluateCheckersBoard(state.board);

  const moves = getAllCheckersLegalMoves(state);
  if (moves.length === 0) return state.turn === 2 ? -1000 : 1000;

  if (state.turn === 2) {
    let best = -Infinity;
    for (const mv of moves) {
      const nxt = stepCheckersMove(state, mv, 'cpu');
      const d = nxt.turn === 2 ? depth : depth - 1;
      best = Math.max(best, checkersMinimax(nxt, d, alpha, beta));
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const mv of moves) {
      const nxt = stepCheckersMove(state, mv, 'cpu');
      const d = nxt.turn === 1 ? depth : depth - 1;
      best = Math.min(best, checkersMinimax(nxt, d, alpha, beta));
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }
}

function pickCheckersCpuMove(state: CheckersState, diff: CpuDifficulty): CheckerMove | null {
  const legal = getAllCheckersLegalMoves(state);
  if (legal.length === 0) return null;
  if (diff === 'easy') {
    return legal[Math.floor(Math.random() * legal.length)];
  }
  if (diff === 'medium') {
    let best = legal[0];
    let bestScore = -Infinity;
    for (const mv of legal) {
      const nxt = stepCheckersMove(state, mv, 'cpu');
      const s = evaluateCheckersBoard(nxt.board) + (mv.captured ? 1.5 : 0);
      if (s > bestScore) {
        bestScore = s;
        best = mv;
      }
    }
    return best;
  }
  let best = legal[0];
  let bestVal = -Infinity;
  for (const mv of legal) {
    const nxt = stepCheckersMove(state, mv, 'cpu');
    const val = checkersMinimax(nxt, 3, -Infinity, Infinity);
    if (val > bestVal) {
      bestVal = val;
      best = mv;
    }
  }
  return best;
}

// ============================================================================
// 4. REVERSI / OTHELLO (8x8) PURE ENGINE
// ============================================================================
const REVERSI_WEIGHTS = [
  [100, -25, 10, 5, 5, 10, -25, 100],
  [-25, -50, -2, -2, -2, -2, -50, -25],
  [10, -2, 4, 2, 2, 4, -2, 10],
  [5, -2, 2, 1, 1, 2, -2, 5],
  [5, -2, 2, 1, 1, 2, -2, 5],
  [10, -2, 4, 2, 2, 4, -2, 10],
  [-25, -50, -2, -2, -2, -2, -50, -25],
  [100, -25, 10, 5, 5, 10, -25, 100],
];

interface ReversiState {
  board: number[][]; // 0 empty, 1 P1 Dark, 2 P2/CPU Ivory
  turn: 1 | 2;
  winner: 0 | 1 | 2 | 'draw';
  notice: string;
}

function createReversiState(): ReversiState {
  const board = Array.from({ length: 8 }, () => Array<number>(8).fill(0));
  board[3][3] = 2;
  board[3][4] = 1;
  board[4][3] = 1;
  board[4][4] = 2;
  return {
    board,
    turn: 1,
    winner: 0,
    notice: 'Player 1 (Obsidian) to move — pick any glowing dot.',
  };
}

function getReversiFlips(board: number[][], r: number, c: number, player: 1 | 2): Array<[number, number]> {
  if (board[r][c] !== 0) return [];
  const opp = player === 1 ? 2 : 1;
  const flips: Array<[number, number]> = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const line: Array<[number, number]> = [];
      let nr = r + dr;
      let nc = c + dc;
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === opp) {
        line.push([nr, nc]);
        nr += dr;
        nc += dc;
      }
      if (line.length > 0 && nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && board[nr][nc] === player) {
        flips.push(...line);
      }
    }
  }
  return flips;
}

function getReversiLegalMoves(board: number[][], player: 1 | 2): Array<{ r: number; c: number; flips: Array<[number, number]> }> {
  const moves: Array<{ r: number; c: number; flips: Array<[number, number]> }> = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const flips = getReversiFlips(board, r, c, player);
      if (flips.length > 0) moves.push({ r, c, flips });
    }
  }
  return moves;
}

function countReversiDiscs(board: number[][]): { p1: number; p2: number } {
  let p1 = 0;
  let p2 = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === 1) p1++;
      else if (board[r][c] === 2) p2++;
    }
  }
  return { p1, p2 };
}

function stepReversiMove(state: ReversiState, r: number, c: number, opponentMode: OpponentMode): ReversiState {
  const flips = getReversiFlips(state.board, r, c, state.turn);
  if (flips.length === 0) return state;

  const next = state.board.map(row => [...row]);
  next[r][c] = state.turn;
  for (const [fr, fc] of flips) next[fr][fc] = state.turn;

  const opp: 1 | 2 = state.turn === 1 ? 2 : 1;
  const oppMoves = getReversiLegalMoves(next, opp);
  const selfMoves = getReversiLegalMoves(next, state.turn);

  if (oppMoves.length > 0) {
    const label = opp === 1 ? 'Player 1 (Obsidian)' : opponentMode === 'cpu' ? 'CPU (Ivory)' : 'Player 2 (Ivory)';
    return { board: next, turn: opp, winner: 0, notice: `${label}'s turn.` };
  }

  if (selfMoves.length > 0) {
    const skipped = opp === 1 ? 'Player 1' : opponentMode === 'cpu' ? 'CPU' : 'Player 2';
    const keeps = state.turn === 1 ? 'Player 1' : opponentMode === 'cpu' ? 'CPU' : 'Player 2';
    return {
      board: next,
      turn: state.turn,
      winner: 0,
      notice: `No legal moves for ${skipped} — turn passes back to ${keeps}!`,
    };
  }

  const { p1, p2 } = countReversiDiscs(next);
  const winner: 1 | 2 | 'draw' = p1 > p2 ? 1 : p2 > p1 ? 2 : 'draw';
  const oppName = opponentMode === 'cpu' ? 'CPU' : 'Player 2';
  return {
    board: next,
    turn: state.turn,
    winner,
    notice:
      winner === 'draw'
        ? `Draw game (${p1}–${p2})!`
        : winner === 1
          ? `Player 1 wins ${p1} to ${p2}!`
          : `${oppName} wins ${p2} to ${p1}!`,
  };
}

function pickReversiCpuMove(board: number[][], diff: CpuDifficulty): { r: number; c: number } | null {
  const legal = getReversiLegalMoves(board, 2);
  if (legal.length === 0) return null;
  if (diff === 'easy') {
    const pick = legal[Math.floor(Math.random() * legal.length)];
    return { r: pick.r, c: pick.c };
  }
  if (diff === 'medium') {
    const sorted = [...legal].sort((a, b) => b.flips.length - a.flips.length);
    return { r: sorted[0].r, c: sorted[0].c };
  }
  let best = legal[0];
  let bestScore = -Infinity;
  for (const mv of legal) {
    const clone = board.map(row => [...row]);
    clone[mv.r][mv.c] = 2;
    for (const [fr, fc] of mv.flips) clone[fr][fc] = 2;
    const oppMobility = getReversiLegalMoves(clone, 1).length;
    const posWeight = REVERSI_WEIGHTS[mv.r][mv.c];
    const score = posWeight * 2 - oppMobility * 6 + mv.flips.length;
    if (score > bestScore) {
      bestScore = score;
      best = mv;
    }
  }
  return { r: best.r, c: best.c };
}

// ============================================================================
// 5. TIC-TAC-TOE (3x3 & 4x4 SUPER GRID) PURE ENGINE
// ============================================================================
interface TttState {
  size: 3 | 4;
  cells: number[]; // 0 empty, 1 X, 2 O
  turn: 1 | 2;
  winner: 0 | 1 | 2 | 'draw';
  winLine: number[];
}

function createTttState(size: 3 | 4): TttState {
  return {
    size,
    cells: Array<number>(size * size).fill(0),
    turn: 1,
    winner: 0,
    winLine: [],
  };
}

function getTttLines(size: 3 | 4): number[][] {
  const lines: number[][] = [];
  for (let r = 0; r < size; r++) {
    lines.push(Array.from({ length: size }, (_, c) => r * size + c));
  }
  for (let c = 0; c < size; c++) {
    lines.push(Array.from({ length: size }, (_, r) => r * size + c));
  }
  lines.push(Array.from({ length: size }, (_, i) => i * size + i));
  lines.push(Array.from({ length: size }, (_, i) => i * size + (size - 1 - i)));
  return lines;
}

function checkTttResult(cells: number[], size: 3 | 4): { winner: 0 | 1 | 2 | 'draw'; line: number[] } {
  for (const line of getTttLines(size)) {
    const first = cells[line[0]];
    if (first !== 0 && line.every(idx => cells[idx] === first)) {
      return { winner: first as 1 | 2, line };
    }
  }
  if (cells.every(v => v !== 0)) return { winner: 'draw', line: [] };
  return { winner: 0, line: [] };
}

function tttMinimax3(cells: number[], depth: number, maximizing: boolean): number {
  const res = checkTttResult(cells, 3);
  if (res.winner === 2) return 10 - depth;
  if (res.winner === 1) return depth - 10;
  if (res.winner === 'draw') return 0;

  let best = maximizing ? -Infinity : Infinity;
  for (let i = 0; i < 9; i++) {
    if (cells[i] !== 0) continue;
    cells[i] = maximizing ? 2 : 1;
    const val = tttMinimax3(cells, depth + 1, !maximizing);
    cells[i] = 0;
    best = maximizing ? Math.max(best, val) : Math.min(best, val);
  }
  return best;
}

function evaluateTtt4(cells: number[]): number {
  let score = 0;
  for (const line of getTttLines(4)) {
    const c2 = line.filter(i => cells[i] === 2).length;
    const c1 = line.filter(i => cells[i] === 1).length;
    if (c1 === 0 && c2 > 0) score += c2 === 3 ? 25 : c2 === 2 ? 6 : 1;
    if (c2 === 0 && c1 > 0) score -= c1 === 3 ? 30 : c1 === 2 ? 7 : 1;
  }
  return score;
}

function tttMinimax4(cells: number[], depth: number, alpha: number, beta: number, maximizing: boolean): number {
  const res = checkTttResult(cells, 4);
  if (res.winner === 2) return 1000 + depth;
  if (res.winner === 1) return -1000 - depth;
  if (res.winner === 'draw' || depth === 0) return evaluateTtt4(cells);

  if (maximizing) {
    let best = -Infinity;
    for (let i = 0; i < 16; i++) {
      if (cells[i] !== 0) continue;
      cells[i] = 2;
      best = Math.max(best, tttMinimax4(cells, depth - 1, alpha, beta, false));
      cells[i] = 0;
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (let i = 0; i < 16; i++) {
      if (cells[i] !== 0) continue;
      cells[i] = 1;
      best = Math.min(best, tttMinimax4(cells, depth - 1, alpha, beta, true));
      cells[i] = 0;
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }
}

function pickTttCpuCell(cells: number[], size: 3 | 4, diff: CpuDifficulty): number | null {
  const empty = cells.map((v, i) => (v === 0 ? i : -1)).filter(i => i !== -1);
  if (empty.length === 0) return null;

  if (diff === 'easy') {
    return empty[Math.floor(Math.random() * empty.length)];
  }

  // Immediate win or block (Medium & Hard)
  for (const player of [2, 1] as const) {
    for (const idx of empty) {
      cells[idx] = player;
      const w = checkTttResult(cells, size).winner === player;
      cells[idx] = 0;
      if (w) return idx;
    }
  }

  if (diff === 'medium') {
    const preferred = size === 3 ? [4, 0, 2, 6, 8] : [5, 6, 9, 10, 0, 3, 12, 15];
    const hit = preferred.find(i => cells[i] === 0);
    return hit ?? empty[0];
  }

  const clone = [...cells];
  let bestIdx = empty[0];
  let bestVal = -Infinity;
  for (const idx of empty) {
    clone[idx] = 2;
    const val =
      size === 3
        ? tttMinimax3(clone, 0, false)
        : tttMinimax4(clone, 3, -Infinity, Infinity, false);
    clone[idx] = 0;
    if (val > bestVal) {
      bestVal = val;
      bestIdx = idx;
    }
  }
  return bestIdx;
}

// ============================================================================
// MAIN SUITE COMPONENT
// ============================================================================
export default function ClassicBoardGamesSuite({
  initialGame = 'mancala',
  allowedGames,
  kindergartenFriendly = false,
  onBack,
}: ClassicBoardGamesSuiteProps) {
  const visibleGames = useMemo(
    () =>
      allowedGames && allowedGames.length > 0
        ? ALL_GAMES.filter(g => allowedGames.includes(g.id))
        : ALL_GAMES,
    [allowedGames]
  );

  const [activeGame, setActiveGame] = useState<ClassicBoardGameId>(() =>
    visibleGames.some(g => g.id === initialGame) ? initialGame : visibleGames[0].id
  );
  const [opponentMode, setOpponentMode] = useState<OpponentMode>('cpu');
  const [difficulty, setDifficulty] = useState<CpuDifficulty>(kindergartenFriendly ? 'easy' : 'medium');

  const [mancala, setMancala] = useState<MancalaState>(createMancalaState);
  const [connect4, setConnect4] = useState<Connect4State>(createConnect4State);
  const [checkers, setCheckers] = useState<CheckersState>(createCheckersState);
  const [selectedChecker, setSelectedChecker] = useState<[number, number] | null>(null);
  const [reversi, setReversi] = useState<ReversiState>(createReversiState);
  const [tttSize, setTttSize] = useState<3 | 4>(3);
  const [ttt, setTtt] = useState<TttState>(() => createTttState(3));

  const cpuTimerRef = useRef<number | null>(null);

  const clearCpuTimer = () => {
    if (cpuTimerRef.current !== null) {
      window.clearTimeout(cpuTimerRef.current);
      cpuTimerRef.current = null;
    }
  };

  useEffect(() => () => clearCpuTimer(), []);

  const resetCurrentGame = (nextTttSize?: 3 | 4) => {
    clearCpuTimer();
    playAppSound('tap');
    if (activeGame === 'mancala') setMancala(createMancalaState());
    else if (activeGame === 'connect4') setConnect4(createConnect4State());
    else if (activeGame === 'checkers') {
      setCheckers(createCheckersState());
      setSelectedChecker(null);
    } else if (activeGame === 'reversi') setReversi(createReversiState());
    else setTtt(createTttState(nextTttSize ?? tttSize));
  };

  // CPU Turn Effect (~380ms delay)
  useEffect(() => {
    clearCpuTimer();
    if (opponentMode !== 'cpu') return;

    if (activeGame === 'mancala' && mancala.turn === 2 && mancala.winner === 0) {
      cpuTimerRef.current = window.setTimeout(() => {
        const pit = pickMancalaCpuPit(mancala, difficulty);
        if (pit !== null) {
          setMancala(prev => stepMancala(prev, pit, 'cpu'));
          playAppSound('tap');
        }
      }, 380);
    } else if (activeGame === 'connect4' && connect4.turn === 2 && connect4.winner === 0) {
      cpuTimerRef.current = window.setTimeout(() => {
        const col = pickConnect4CpuCol(connect4.board, difficulty);
        if (col !== null) {
          setConnect4(prev => {
            const r = findConnect4Row(prev.board, col);
            if (r === -1) return prev;
            const nb = prev.board.map(row => [...row]);
            nb[r][col] = 2;
            const res = checkConnect4Win(nb);
            if (res.winner !== 0) playAppSound(res.winner === 1 ? 'cheer' : 'chime');
            else playAppSound('tap');
            return { board: nb, turn: 1, winner: res.winner, winCells: res.cells };
          });
        }
      }, 380);
    } else if (activeGame === 'checkers' && checkers.turn === 2 && checkers.winner === 0) {
      cpuTimerRef.current = window.setTimeout(() => {
        const mv = pickCheckersCpuMove(checkers, difficulty);
        if (mv) {
          setCheckers(prev => stepCheckersMove(prev, mv, 'cpu'));
          playAppSound(mv.captured ? 'score' : 'tap');
        }
      }, 380);
    } else if (activeGame === 'reversi' && reversi.turn === 2 && reversi.winner === 0) {
      cpuTimerRef.current = window.setTimeout(() => {
        const mv = pickReversiCpuMove(reversi.board, difficulty);
        if (mv) {
          setReversi(prev => stepReversiMove(prev, mv.r, mv.c, 'cpu'));
          playAppSound('tap');
        }
      }, 380);
    } else if (activeGame === 'tictactoe' && ttt.turn === 2 && ttt.winner === 0) {
      cpuTimerRef.current = window.setTimeout(() => {
        const cell = pickTttCpuCell(ttt.cells, ttt.size, difficulty);
        if (cell !== null) {
          setTtt(prev => {
            if (prev.cells[cell] !== 0) return prev;
            const nc = [...prev.cells];
            nc[cell] = 2;
            const res = checkTttResult(nc, prev.size);
            if (res.winner !== 0) playAppSound(res.winner === 1 ? 'cheer' : 'chime');
            else playAppSound('tap');
            return { ...prev, cells: nc, turn: 1, winner: res.winner, winLine: res.line };
          });
        }
      }, 380);
    }

    return () => clearCpuTimer();
  }, [activeGame, opponentMode, difficulty, mancala, connect4, checkers, reversi, ttt]);

  // Checkers legal highlights
  const checkersLegalMoves = useMemo(() => getAllCheckersLegalMoves(checkers), [checkers]);
  const checkersDestinations = useMemo(() => {
    const activeSq = checkers.lockedJumpPiece ?? selectedChecker;
    if (!activeSq) return new Map<string, CheckerMove>();
    const map = new Map<string, CheckerMove>();
    for (const mv of checkersLegalMoves) {
      if (mv.fromR === activeSq[0] && mv.fromC === activeSq[1]) {
        map.set(`${mv.toR},${mv.toC}`, mv);
      }
    }
    return map;
  }, [checkers.lockedJumpPiece, selectedChecker, checkersLegalMoves]);

  // Reversi legal map + score
  const reversiLegalMap = useMemo(() => {
    const map = new Map<string, boolean>();
    if (reversi.winner === 0) {
      for (const m of getReversiLegalMoves(reversi.board, reversi.turn)) {
        map.set(`${m.r},${m.c}`, true);
      }
    }
    return map;
  }, [reversi]);
  const reversiScores = useMemo(() => countReversiDiscs(reversi.board), [reversi.board]);

  const p2Name = opponentMode === 'cpu' ? `CPU (${difficulty})` : 'Player 2';

  return (
    <div className="space-y-4 rounded-2xl border border-[#dfd9c7] bg-[#fcfbf7] p-4 text-[#263e37] dark:border-white/15 dark:bg-[#101815] dark:text-[#e6e4d8]">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {onBack && (
            <button
              type="button"
              onClick={() => {
                clearCpuTimer();
                onBack();
              }}
              className="inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1 text-xs font-semibold hover:bg-black/5"
            >
              <ArrowLeft size={13} /> Back
            </button>
          )}
          <div>
            <h3 className="flex items-center gap-1.5 text-base font-bold">
              <Trophy size={17} className="text-amber-600 dark:text-amber-400" />
              Classic Board Games Suite
            </h3>
            <p className="text-xs opacity-75">
              100% Deterministic On-Device Strategy · Zero AI/Network
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => resetCurrentGame()}
          className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
        >
          <RotateCcw size={13} /> New Game
        </button>
      </div>

      {/* Game Selector Pill Bar */}
      <div className="flex flex-wrap gap-1.5">
        {visibleGames.map(g => (
          <button
            key={g.id}
            type="button"
            onClick={() => {
              clearCpuTimer();
              setActiveGame(g.id);
              playAppSound('tap');
            }}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              activeGame === g.id
                ? 'bg-amber-600 text-white shadow-sm'
                : 'border border-current/20 hover:bg-black/5'
            }`}
          >
            {g.label} <span className="opacity-75">· {g.badge}</span>
          </button>
        ))}
      </div>

      {/* Opponent & Difficulty Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-current/15 bg-white/70 p-2.5 dark:bg-black/25">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setOpponentMode('cpu')}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
              opponentMode === 'cpu' ? 'bg-sky-600 text-white' : 'border border-current/20'
            }`}
          >
            <Sparkles size={12} /> vs. CPU
          </button>
          <button
            type="button"
            onClick={() => setOpponentMode('pvp')}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
              opponentMode === 'pvp' ? 'bg-sky-600 text-white' : 'border border-current/20'
            }`}
          >
            <Users size={12} /> 2-Player Pass &amp; Play
          </button>
        </div>

        {opponentMode === 'cpu' && (
          <div className="flex items-center gap-1">
            {(['easy', 'medium', 'hard'] as const).map(d => (
              <button
                key={d}
                type="button"
                onClick={() => setDifficulty(d)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ${
                  difficulty === d ? 'bg-emerald-600 text-white' : 'border border-current/20 opacity-80'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ==================== GAME 1: MANCALA ==================== */}
      {activeGame === 'mancala' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-semibold">
            <span>{mancala.notice}</span>
            <span>P1: {mancala.pits[6]} | {p2Name}: {mancala.pits[13]}</span>
          </div>

          <div className="grid grid-cols-8 gap-2 rounded-2xl border-2 border-amber-800/40 bg-gradient-to-br from-[#5d3a1a] to-[#3f2610] p-3 text-amber-100 shadow-lg">
            {/* P2 Store (left, index 13) */}
            <div className="row-span-2 flex flex-col items-center justify-center rounded-2xl border border-amber-400/40 bg-black/30 p-2">
              <span className="text-[10px] font-bold uppercase opacity-80">{opponentMode === 'cpu' ? 'CPU' : 'P2'}</span>
              <span className="mt-1 text-2xl font-black text-amber-300">{mancala.pits[13]}</span>
            </div>

            {/* Top Row: P2 Pits 12..7 (R->L becomes L->R visually) */}
            {[12, 11, 10, 9, 8, 7].map(idx => {
              const count = mancala.pits[idx];
              const canClick =
                opponentMode === 'pvp' && mancala.turn === 2 && mancala.winner === 0 && count > 0;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!canClick}
                  onClick={() => {
                    setMancala(prev => stepMancala(prev, idx, opponentMode));
                    playAppSound('tap');
                  }}
                  className={`flex min-h-[72px] flex-col items-center justify-between rounded-xl border p-1.5 transition ${
                    canClick
                      ? 'border-amber-300/70 bg-black/25 hover:bg-amber-900/50'
                      : 'border-amber-500/25 bg-black/20 opacity-90'
                  } ${mancala.lastPit === idx ? 'ring-2 ring-amber-300' : ''}`}
                >
                  <div className="flex flex-wrap justify-center gap-0.5">
                    {Array.from({ length: Math.min(count, 10) }).map((_, si) => (
                      <span key={si} className="h-2 w-2 rounded-full bg-amber-300" />
                    ))}
                  </div>
                  <span className="text-sm font-black">{count}</span>
                </button>
              );
            })}

            {/* P1 Store (right, index 6) */}
            <div className="row-span-2 flex flex-col items-center justify-center rounded-2xl border border-emerald-400/50 bg-black/30 p-2">
              <span className="text-[10px] font-bold uppercase opacity-80">P1</span>
              <span className="mt-1 text-2xl font-black text-emerald-300">{mancala.pits[6]}</span>
            </div>

            {/* Bottom Row: P1 Pits 0..5 */}
            {[0, 1, 2, 3, 4, 5].map(idx => {
              const count = mancala.pits[idx];
              const canClick = mancala.turn === 1 && mancala.winner === 0 && count > 0;
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!canClick}
                  onClick={() => {
                    setMancala(prev => stepMancala(prev, idx, opponentMode));
                    playAppSound('tap');
                  }}
                  className={`flex min-h-[72px] flex-col items-center justify-between rounded-xl border p-1.5 transition ${
                    canClick
                      ? 'border-emerald-300/70 bg-black/25 hover:bg-emerald-900/50'
                      : 'border-amber-500/25 bg-black/20 opacity-90'
                  } ${mancala.lastPit === idx ? 'ring-2 ring-emerald-300' : ''}`}
                >
                  <div className="flex flex-wrap justify-center gap-0.5">
                    {Array.from({ length: Math.min(count, 10) }).map((_, si) => (
                      <span key={si} className="h-2 w-2 rounded-full bg-emerald-300" />
                    ))}
                  </div>
                  <span className="text-sm font-black">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== GAME 2: CONNECT FOUR ==================== */}
      {activeGame === 'connect4' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2 text-xs font-semibold">
            <span>
              {connect4.winner === 0
                ? `${connect4.turn === 1 ? 'Player 1 (Amber)' : `${p2Name} (Rose)`} to drop`
                : connect4.winner === 'draw'
                  ? 'Draw game — board full!'
                  : `${connect4.winner === 1 ? 'Player 1 (Amber)' : `${p2Name} (Rose)`} connects 4!`}
            </span>
          </div>

          <div className="mx-auto max-w-[380px] rounded-2xl border-2 border-blue-900 bg-blue-700 p-2.5 shadow-lg">
            <div className="grid grid-cols-7 gap-1.5">
              {connect4.board.map((row, r) =>
                row.map((val, c) => {
                  const isWinCell = connect4.winCells.some(([wr, wc]) => wr === r && wc === c);
                  const canDrop =
                    connect4.winner === 0 &&
                    (opponentMode === 'pvp' || connect4.turn === 1) &&
                    findConnect4Row(connect4.board, c) !== -1;
                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      disabled={!canDrop}
                      aria-label={`Drop column ${c + 1}`}
                      onClick={() => {
                        const targetRow = findConnect4Row(connect4.board, c);
                        if (targetRow === -1) return;
                        setConnect4(prev => {
                          const nb = prev.board.map(rw => [...rw]);
                          nb[targetRow][c] = prev.turn;
                          const res = checkConnect4Win(nb);
                          if (res.winner !== 0) playAppSound('cheer');
                          else playAppSound('tap');
                          return {
                            board: nb,
                            turn: prev.turn === 1 ? 2 : 1,
                            winner: res.winner,
                            winCells: res.cells,
                          };
                        });
                      }}
                      className={`aspect-square rounded-full border-2 transition ${
                        val === 1
                          ? 'border-amber-200 bg-amber-400'
                          : val === 2
                            ? 'border-rose-200 bg-rose-500'
                            : 'border-blue-900/70 bg-slate-900/75 hover:bg-slate-800'
                      } ${isWinCell ? 'ring-4 ring-white animate-pulse' : ''}`}
                    />
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== GAME 3: CHECKERS ==================== */}
      {activeGame === 'checkers' && (
        <div className="space-y-3">
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold">
            {checkers.notice}
          </div>

          <div className="mx-auto grid max-w-[380px] grid-cols-8 overflow-hidden rounded-xl border-2 border-stone-700 shadow-lg">
            {checkers.board.map((row, r) =>
              row.map((piece, c) => {
                const isDarkSq = (r + c) % 2 === 1;
                const destMove = checkersDestinations.get(`${r},${c}`);
                const isSelected =
                  (checkers.lockedJumpPiece?.[0] === r && checkers.lockedJumpPiece?.[1] === c) ||
                  (selectedChecker?.[0] === r && selectedChecker?.[1] === c);

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    disabled={!isDarkSq || checkers.winner !== 0 || (opponentMode === 'cpu' && checkers.turn === 2)}
                    onClick={() => {
                      if (destMove) {
                        const nextState = stepCheckersMove(checkers, destMove, opponentMode);
                        setCheckers(nextState);
                        setSelectedChecker(nextState.lockedJumpPiece);
                        playAppSound(destMove.captured ? 'score' : 'tap');
                        return;
                      }
                      if (checkers.lockedJumpPiece) return;
                      if (piece && piece.player === checkers.turn) {
                        const hasMoves = checkersLegalMoves.some(m => m.fromR === r && m.fromC === c);
                        if (hasMoves) {
                          setSelectedChecker([r, c]);
                          playAppSound('tap');
                        }
                      }
                    }}
                    className={`relative flex aspect-square items-center justify-center ${
                      isDarkSq ? 'bg-stone-800' : 'bg-stone-200'
                    } ${isSelected ? 'ring-2 ring-inset ring-sky-400' : ''}`}
                  >
                    {destMove && (
                      <span className="h-3 w-3 rounded-full bg-emerald-400 ring-2 ring-white/80" />
                    )}
                    {piece && (
                      <span
                        className={`flex h-4/5 w-4/5 items-center justify-center rounded-full border-2 text-xs font-black shadow ${
                          piece.player === 1
                            ? 'border-emerald-200 bg-emerald-600 text-white'
                            : 'border-amber-100 bg-amber-400 text-stone-950'
                        }`}
                      >
                        {piece.king ? '♔' : ''}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ==================== GAME 4: REVERSI / OTHELLO ==================== */}
      {activeGame === 'reversi' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold">
            <span>{reversi.notice}</span>
            <span>
              Obsidian: {reversiScores.p1} | {p2Name}: {reversiScores.p2}
            </span>
          </div>

          <div className="mx-auto grid max-w-[380px] grid-cols-8 gap-0.5 rounded-xl border-2 border-emerald-950 bg-emerald-900 p-1.5 shadow-lg">
            {reversi.board.map((row, r) =>
              row.map((val, c) => {
                const isLegal =
                  reversiLegalMap.has(`${r},${c}`) &&
                  (opponentMode === 'pvp' || reversi.turn === 1);
                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    disabled={!isLegal}
                    aria-label={`Reversi ${r + 1},${c + 1}`}
                    onClick={() => {
                      setReversi(prev => stepReversiMove(prev, r, c, opponentMode));
                      playAppSound('tap');
                    }}
                    className="flex aspect-square items-center justify-center rounded-sm bg-emerald-700 hover:bg-emerald-600"
                  >
                    {val === 1 && <span className="h-4/5 w-4/5 rounded-full border border-slate-500 bg-slate-950 shadow" />}
                    {val === 2 && <span className="h-4/5 w-4/5 rounded-full border border-slate-300 bg-amber-50 shadow" />}
                    {val === 0 && isLegal && <span className="h-2.5 w-2.5 rounded-full bg-amber-300/80" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ==================== GAME 5: TIC-TAC-TOE (3x3 & 4x4) ==================== */}
      {activeGame === 'tictactoe' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {([3, 4] as const).map(sz => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => {
                    setTttSize(sz);
                    setTtt(createTttState(sz));
                  }}
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    tttSize === sz ? 'bg-sky-600 text-white' : 'border border-current/20'
                  }`}
                >
                  {sz === 3 ? '3×3 Classic' : '4×4 Super Grid'}
                </button>
              ))}
            </div>
            <span className="text-xs font-semibold">
              {ttt.winner === 0
                ? `${ttt.turn === 1 ? 'Player 1 (X)' : `${p2Name} (O)`}'s turn`
                : ttt.winner === 'draw'
                  ? 'Draw game!'
                  : `${ttt.winner === 1 ? 'Player 1 (X)' : `${p2Name} (O)`} wins!`}
            </span>
          </div>

          <div
            className="mx-auto grid max-w-[300px] gap-2"
            style={{ gridTemplateColumns: `repeat(${ttt.size}, minmax(0, 1fr))` }}
          >
            {ttt.cells.map((val, idx) => {
              const isWin = ttt.winLine.includes(idx);
              const canPlay =
                val === 0 &&
                ttt.winner === 0 &&
                (opponentMode === 'pvp' || ttt.turn === 1);
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={!canPlay}
                  onClick={() => {
                    setTtt(prev => {
                      if (prev.cells[idx] !== 0 || prev.winner !== 0) return prev;
                      const nc = [...prev.cells];
                      nc[idx] = prev.turn;
                      const res = checkTttResult(nc, prev.size);
                      if (res.winner !== 0) playAppSound('cheer');
                      else playAppSound('tap');
                      return { ...prev, cells: nc, turn: prev.turn === 1 ? 2 : 1, winner: res.winner, winLine: res.line };
                    });
                  }}
                  className={`flex aspect-square items-center justify-center rounded-2xl border-2 text-2xl font-black transition ${
                    isWin
                      ? 'border-emerald-500 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                      : 'border-current/20 bg-white/80 hover:bg-sky-500/10 dark:bg-black/30'
                  }`}
                >
                  {val === 1 ? '✕' : val === 2 ? '◯' : ''}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
