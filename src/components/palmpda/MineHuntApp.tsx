import { useEffect, useMemo, useState } from 'react';
import { Flag, RotateCcw, Trophy } from 'lucide-react';
import type { PalmDifficulty } from '../../lib/palm-data-v2';

interface BoardConfig {
  label: string;
  size: number;
  mines: number;
}

const CONFIGS: Record<PalmDifficulty, BoardConfig> = {
  easy: { label: 'Easy', size: 7, mines: 8 },
  medium: { label: 'Medium', size: 9, mines: 14 },
  hard: { label: 'Hard', size: 11, mines: 22 },
};

interface Cell {
  mine: boolean;
  revealed: boolean;
  flagged: boolean;
  adjacent: number;
}

type Status = 'ready' | 'playing' | 'won' | 'lost';

const NUMBER_COLORS = [
  '',
  'text-sky-300',
  'text-emerald-300',
  'text-rose-300',
  'text-indigo-300',
  'text-amber-300',
  'text-cyan-300',
  'text-pink-300',
  'text-slate-200',
];

function makeEmptyBoard(size: number): Cell[][] {
  return Array.from({ length: size }, () =>
    Array.from({ length: size }, () => ({ mine: false, revealed: false, flagged: false, adjacent: 0 }))
  );
}

function seedBoard(size: number, mines: number, safeR: number, safeC: number): Cell[][] {
  const board = makeEmptyBoard(size);
  let placed = 0;
  while (placed < mines) {
    const r = Math.floor(Math.random() * size);
    const c = Math.floor(Math.random() * size);
    if (board[r][c].mine) continue;
    if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
    board[r][c].mine = true;
    placed += 1;
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (board[r][c].mine) continue;
      let count = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < size && nc >= 0 && nc < size && board[nr][nc].mine) {
            count += 1;
          }
        }
      }
      board[r][c].adjacent = count;
    }
  }
  return board;
}

function cloneBoard(board: Cell[][]): Cell[][] {
  return board.map((row) => row.map((cell) => ({ ...cell })));
}

function floodReveal(board: Cell[][], startR: number, startC: number): void {
  const size = board.length;
  const stack: Array<[number, number]> = [[startR, startC]];
  while (stack.length > 0) {
    const [r, c] = stack.pop()!;
    const cell = board[r][c];
    if (cell.revealed || cell.flagged) continue;
    cell.revealed = true;
    if (cell.adjacent === 0 && !cell.mine) {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < size && nc >= 0 && nc < size && !board[nr][nc].revealed) {
            stack.push([nr, nc]);
          }
        }
      }
    }
  }
}

function checkWin(board: Cell[][], mines: number): boolean {
  let hidden = 0;
  for (const row of board) {
    for (const cell of row) {
      if (!cell.revealed) hidden += 1;
    }
  }
  return hidden === mines;
}

interface MineHuntAppProps {
  bestTimes: Record<PalmDifficulty, number | null>;
  onWin: (difficulty: PalmDifficulty, seconds: number) => void;
}

export function MineHuntApp({ bestTimes, onWin }: MineHuntAppProps) {
  const [difficulty, setDifficulty] = useState<PalmDifficulty>('easy');
  const cfg = CONFIGS[difficulty];
  const [board, setBoard] = useState<Cell[][]>(() => makeEmptyBoard(CONFIGS.easy.size));
  const [status, setStatus] = useState<Status>('ready');
  const [flagMode, setFlagMode] = useState(false);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (status !== 'playing') return;
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [status]);

  const flaggedCount = useMemo(
    () => board.reduce((sum, row) => sum + row.filter((cell) => cell.flagged).length, 0),
    [board]
  );

  const reset = (nextDiff: PalmDifficulty = difficulty) => {
    setDifficulty(nextDiff);
    setBoard(makeEmptyBoard(CONFIGS[nextDiff].size));
    setStatus('ready');
    setSeconds(0);
  };

  const handleCellClick = (r: number, c: number) => {
    if (status === 'won' || status === 'lost') return;
    if (flagMode) {
      toggleFlag(r, c);
      return;
    }
    let next = status === 'ready' ? seedBoard(cfg.size, cfg.mines, r, c) : cloneBoard(board);
    if (next[r][c].flagged || next[r][c].revealed) return;
    if (status === 'ready') setStatus('playing');
    if (next[r][c].mine) {
      for (const row of next) {
        for (const cell of row) {
          if (cell.mine) cell.revealed = true;
        }
      }
      setBoard(next);
      setStatus('lost');
      return;
    }
    floodReveal(next, r, c);
    setBoard(next);
    if (checkWin(next, cfg.mines)) {
      const elapsed = Math.max(1, seconds);
      setStatus('won');
      onWin(difficulty, elapsed);
    }
  };

  const toggleFlag = (r: number, c: number) => {
    if (status === 'won' || status === 'lost') return;
    if (board[r][c].revealed) return;
    const next = cloneBoard(board);
    next[r][c].flagged = !next[r][c].flagged;
    setBoard(next);
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-[#1f2530] p-3">
        <div className="flex gap-1.5">
          {(Object.keys(CONFIGS) as PalmDifficulty[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => reset(key)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                difficulty === key
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-white/5 text-white/75 hover:bg-white/10'
              }`}
            >
              {CONFIGS[key].label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => reset(difficulty)}
          className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-white/85 hover:bg-white/10"
        >
          <RotateCcw size={12} /> Reset
        </button>
      </div>

      <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#1f2530] px-4 py-2.5 text-xs">
        <span className="font-mono text-white/85">Mines: {Math.max(0, cfg.mines - flaggedCount)}</span>
        <button
          type="button"
          onClick={() => setFlagMode((f) => !f)}
          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium transition ${
            flagMode ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-white/80 hover:bg-white/15'
          }`}
        >
          <Flag size={12} /> {flagMode ? 'Flag On' : 'Dig Mode'}
        </button>
        <span className="font-mono text-white/85">{seconds}s</span>
      </div>

      <div
        className="mx-auto grid gap-1 rounded-2xl border border-white/10 bg-[#11161f] p-2.5"
        style={{ gridTemplateColumns: `repeat(${cfg.size}, minmax(0, 1fr))` }}
      >
        {board.map((row, r) =>
          row.map((cell, c) => (
            <button
              key={`${r}-${c}`}
              type="button"
              onClick={() => handleCellClick(r, c)}
              onContextMenu={(e) => {
                e.preventDefault();
                toggleFlag(r, c);
              }}
              aria-label={`Row ${r + 1} Column ${c + 1}`}
              className={`flex aspect-square items-center justify-center rounded-md text-xs font-bold transition select-none ${
                cell.revealed
                  ? cell.mine
                    ? 'bg-rose-600/80 text-white'
                    : 'bg-[#252e3d] ' + (NUMBER_COLORS[cell.adjacent] || '')
                  : 'bg-[#313c50] hover:bg-[#3c4a63] active:scale-95'
              }`}
            >
              {cell.revealed
                ? cell.mine
                  ? '●'
                  : cell.adjacent > 0
                    ? cell.adjacent
                    : ''
                : cell.flagged
                  ? '⚑'
                  : ''}
            </button>
          ))
        )}
      </div>

      {status === 'won' && (
        <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/15 p-3 text-center text-sm font-medium text-emerald-200">
          Cleared in {seconds}s! Best saved to palm_data_v2.
        </div>
      )}
      {status === 'lost' && (
        <div className="rounded-2xl border border-rose-400/40 bg-rose-500/15 p-3 text-center text-sm font-medium text-rose-200">
          Hit a mine. Tap Reset to try again.
        </div>
      )}

      <div className="flex items-center justify-center gap-4 rounded-2xl border border-white/10 bg-[#1f2530] px-4 py-2.5 text-xs text-white/70">
        <Trophy size={13} className="text-amber-300" />
        <span>Easy: {bestTimes.easy !== null ? `${bestTimes.easy}s` : '—'}</span>
        <span>Med: {bestTimes.medium !== null ? `${bestTimes.medium}s` : '—'}</span>
        <span>Hard: {bestTimes.hard !== null ? `${bestTimes.hard}s` : '—'}</span>
      </div>
    </div>
  );
}
