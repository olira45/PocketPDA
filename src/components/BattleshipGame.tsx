import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Compass, RotateCw, Shield, Shuffle, Trophy } from 'lucide-react';
import { sharedAudioBus64 } from '../lib/engine-64bit';

const GRID_SIZE = 10;
const ROW_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'] as const;

interface ShipDef {
  id: string;
  name: string;
  size: number;
}

const FLEET: readonly ShipDef[] = [
  { id: 'carrier', name: 'Carrier', size: 5 },
  { id: 'battleship', name: 'Battleship', size: 4 },
  { id: 'cruiser', name: 'Cruiser', size: 3 },
  { id: 'submarine', name: 'Submarine', size: 3 },
  { id: 'destroyer', name: 'Destroyer', size: 2 },
];

interface PlacedShip {
  id: string;
  name: string;
  size: number;
  cells: number[]; // row * 10 + col
}

interface BattleshipRecord {
  wins: number;
  losses: number;
}

const STATS_KEY = 'pocket_pda_battleship_stats_v1';

function loadStats(): BattleshipRecord {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return { wins: 0, losses: 0 };
    const p = JSON.parse(raw) as Partial<BattleshipRecord>;
    return { wins: Number(p.wins) || 0, losses: Number(p.losses) || 0 };
  } catch {
    return { wins: 0, losses: 0 };
  }
}

function saveStats(next: BattleshipRecord) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(next));
  } catch {}
}

function coordLabel(idx: number): string {
  const r = Math.floor(idx / GRID_SIZE);
  const c = idx % GRID_SIZE;
  return `${ROW_LABELS[r]}${c + 1}`;
}

function canPlaceShip(
  ships: PlacedShip[],
  row: number,
  col: number,
  size: number,
  horizontal: boolean
): number[] | null {
  const cells: number[] = [];
  const occupied = new Set(ships.flatMap(s => s.cells));
  for (let i = 0; i < size; i++) {
    const r = horizontal ? row : row + i;
    const c = horizontal ? col + i : col;
    if (r < 0 || r >= GRID_SIZE || c < 0 || c >= GRID_SIZE) return null;
    const idx = r * GRID_SIZE + c;
    if (occupied.has(idx)) return null;
    cells.push(idx);
  }
  return cells;
}

function randomFleetPlacement(): PlacedShip[] {
  const placed: PlacedShip[] = [];
  for (const def of FLEET) {
    let done = false;
    for (let attempt = 0; attempt < 250 && !done; attempt++) {
      const horiz = Math.random() < 0.5;
      const r = Math.floor(Math.random() * GRID_SIZE);
      const c = Math.floor(Math.random() * GRID_SIZE);
      const cells = canPlaceShip(placed, r, c, def.size, horiz);
      if (cells) {
        placed.push({ ...def, cells });
        done = true;
      }
    }
  }
  return placed;
}

function playSonarSfx(kind: 'ping' | 'hit' | 'sunk' | 'win') {
  sharedAudioBus64.unlock();
  if (kind === 'ping') {
    sharedAudioBus64.playTone(880, 0.09, 'sine', 'PARLOR_ACOUSTIC');
  } else if (kind === 'hit') {
    sharedAudioBus64.playNoiseBurst(0.18, 520);
    sharedAudioBus64.playTone(150, 0.16, 'sawtooth', 'TIA_POKEY');
  } else if (kind === 'sunk') {
    sharedAudioBus64.playNoiseBurst(0.28, 360);
    sharedAudioBus64.playTone(260, 0.18, 'triangle', 'PARLOR_ACOUSTIC');
  } else {
    sharedAudioBus64.playTone(523, 0.14, 'triangle', 'PARLOR_ACOUSTIC');
    sharedAudioBus64.playTone(659, 0.14, 'triangle', 'PARLOR_ACOUSTIC');
    sharedAudioBus64.playTone(784, 0.24, 'triangle', 'PARLOR_ACOUSTIC');
  }
}

export interface BattleshipGameProps {
  wing?: 'PARLOR' | 'KID';
  onBack?: () => void;
}

export const BattleshipGame: React.FC<BattleshipGameProps> = ({ wing = 'PARLOR', onBack }) => {
  const [phase, setPhase] = useState<'setup' | 'battle' | 'over'>('setup');
  const [horizontal, setHorizontal] = useState(true);
  const [playerShips, setPlayerShips] = useState<PlacedShip[]>(() => randomFleetPlacement());
  const [enemyShips, setEnemyShips] = useState<PlacedShip[]>(() => randomFleetPlacement());
  const [playerShots, setPlayerShots] = useState<Record<number, 'hit' | 'miss'>>({});
  const [enemyShots, setEnemyShots] = useState<Record<number, 'hit' | 'miss'>>({});
  const [winner, setWinner] = useState<'player' | 'wednesday' | null>(null);
  const [statusLine, setStatusLine] = useState('Position your 5 ships or randomize, then begin naval battle.');
  const [coachEnabled, setCoachEnabled] = useState(false); // Defaults OFF!
  const [stats, setStats] = useState<BattleshipRecord>(loadStats);
  const [busyAi, setBusyAi] = useState(false);

  const nextShipToPlace = useMemo(
    () => FLEET.find(f => !playerShips.some(p => p.id === f.id)) ?? null,
    [playerShips]
  );

  const playerOccupied = useMemo(() => new Set(playerShips.flatMap(s => s.cells)), [playerShips]);
  const enemyOccupied = useMemo(() => new Set(enemyShips.flatMap(s => s.cells)), [enemyShips]);

  const enemySunkIds = useMemo(() => {
    return new Set(
      enemyShips.filter(s => s.cells.every(c => playerShots[c] === 'hit')).map(s => s.id)
    );
  }, [enemyShips, playerShots]);

  const playerSunkIds = useMemo(() => {
    return new Set(
      playerShips.filter(s => s.cells.every(c => enemyShots[c] === 'hit')).map(s => s.id)
    );
  }, [playerShips, enemyShots]);

  const startBattle = () => {
    if (playerShips.length < FLEET.length) return;
    setEnemyShips(randomFleetPlacement());
    setPlayerShots({});
    setEnemyShots({});
    setWinner(null);
    setPhase('battle');
    setStatusLine('Battle stations! Fire on the Enemy Sea grid (A1–J10).');
    playSonarSfx('ping');
  };

  const resetToSetup = () => {
    setPlayerShips(randomFleetPlacement());
    setEnemyShips(randomFleetPlacement());
    setPlayerShots({});
    setEnemyShots({});
    setWinner(null);
    setBusyAi(false);
    setPhase('setup');
    setStatusLine('Position your 5 ships or randomize, then begin naval battle.');
  };

  const pickWednesdayTarget = useCallback(
    (shots: Record<number, 'hit' | 'miss'>, ships: PlacedShip[]): number => {
      // Hunt adjacent cells of any damaged but unsunk player ship
      const unsunkHits: number[] = [];
      for (const sh of ships) {
        const isSunk = sh.cells.every(c => shots[c] === 'hit');
        if (!isSunk) {
          for (const c of sh.cells) {
            if (shots[c] === 'hit') unsunkHits.push(c);
          }
        }
      }
      if (unsunkHits.length > 0) {
        const candidates: number[] = [];
        for (const h of unsunkHits) {
          const r = Math.floor(h / GRID_SIZE);
          const c = h % GRID_SIZE;
          const dirs = [
            [r - 1, c],
            [r + 1, c],
            [r, c - 1],
            [r, c + 1],
          ];
          for (const [nr, nc] of dirs) {
            if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
              const ni = nr * GRID_SIZE + nc;
              if (!shots[ni]) candidates.push(ni);
            }
          }
        }
        if (candidates.length > 0) {
          return candidates[Math.floor(Math.random() * candidates.length)];
        }
      }
      // Checkerboard parity search
      const parityPool: number[] = [];
      const fallbackPool: number[] = [];
      for (let i = 0; i < 100; i++) {
        if (shots[i]) continue;
        const r = Math.floor(i / GRID_SIZE);
        const c = i % GRID_SIZE;
        if ((r + c) % 2 === 0) parityPool.push(i);
        else fallbackPool.push(i);
      }
      const pool = parityPool.length > 0 ? parityPool : fallbackPool;
      return pool[Math.floor(Math.random() * pool.length)] ?? 0;
    },
    []
  );

  useEffect(() => {
    return () => setBusyAi(false);
  }, []);

  const handleSetupCellClick = (idx: number) => {
    if (phase !== 'setup' || !nextShipToPlace) return;
    const r = Math.floor(idx / GRID_SIZE);
    const c = idx % GRID_SIZE;
    const cells = canPlaceShip(playerShips, r, c, nextShipToPlace.size, horizontal);
    if (!cells) {
      setStatusLine(`Cannot fit ${nextShipToPlace.name} (${nextShipToPlace.size}) at ${coordLabel(idx)} ${horizontal ? 'horizontally' : 'vertically'}.`);
      return;
    }
    const next = [...playerShips, { ...nextShipToPlace, cells }];
    setPlayerShips(next);
    playSonarSfx('ping');
    const rem = FLEET.find(f => !next.some(p => p.id === f.id));
    setStatusLine(rem ? `Placed ${nextShipToPlace.name}. Next: place ${rem.name} (${rem.size} cells).` : 'All 5 ships deployed! Press Launch Battle.');
  };

  const handlePlayerFire = (idx: number) => {
    if (phase !== 'battle' || busyAi || playerShots[idx]) return;
    const isHit = enemyOccupied.has(idx);
    const nextPlayerShots: Record<number, 'hit' | 'miss'> = { ...playerShots, [idx]: isHit ? 'hit' : 'miss' };
    setPlayerShots(nextPlayerShots);

    const sunkNow = enemyShips.find(s => s.cells.includes(idx) && s.cells.every(c => nextPlayerShots[c] === 'hit'));
    const allEnemySunk = enemyShips.every(s => s.cells.every(c => nextPlayerShots[c] === 'hit'));

    if (allEnemySunk) {
      playSonarSfx('win');
      setWinner('player');
      setPhase('over');
      const nextStats = { wins: stats.wins + 1, losses: stats.losses };
      setStats(nextStats);
      saveStats(nextStats);
      setStatusLine(`Victory at ${coordLabel(idx)}! All 5 enemy vessels neutralized.`);
      return;
    }

    if (sunkNow) {
      playSonarSfx('sunk');
      setStatusLine(`Direct hit at ${coordLabel(idx)} — enemy ${sunkNow.name} SUNK!`);
    } else if (isHit) {
      playSonarSfx('hit');
      setStatusLine(`Hit at ${coordLabel(idx)}! Wednesday returning salvo…`);
    } else {
      playSonarSfx('ping');
      setStatusLine(`Splash at ${coordLabel(idx)}. Wednesday scanning…`);
    }

    setBusyAi(true);
    window.setTimeout(() => {
      const target = pickWednesdayTarget(enemyShots, playerShips);
      const aiHit = playerOccupied.has(target);
      const nextEnemyShots: Record<number, 'hit' | 'miss'> = { ...enemyShots, [target]: aiHit ? 'hit' : 'miss' };
      setEnemyShots(nextEnemyShots);
      setBusyAi(false);

      const allPlayerSunk = playerShips.every(s => s.cells.every(c => nextEnemyShots[c] === 'hit'));
      if (allPlayerSunk) {
        playSonarSfx('sunk');
        setWinner('wednesday');
        setPhase('over');
        const nextStats = { wins: stats.wins, losses: stats.losses + 1 };
        setStats(nextStats);
        saveStats(nextStats);
        setStatusLine(`Wednesday sank your fleet on ${coordLabel(target)}. Review the board or play again!`);
      } else if (aiHit) {
        const hitShip = playerShips.find(s => s.cells.includes(target));
        const wasSunk = hitShip && hitShip.cells.every(c => nextEnemyShots[c] === 'hit');
        setStatusLine(
          wasSunk
            ? `Wednesday hit ${coordLabel(target)} and sank your ${hitShip.name}! Your turn.`
            : `Wednesday scored a hit at ${coordLabel(target)}. Your turn!`
        );
      } else {
        setStatusLine(`Wednesday fired at ${coordLabel(target)} — Miss! Your salvo.`);
      }
    }, 320);
  };

  return (
    <div className="space-y-3 rounded-2xl border border-sky-500/35 bg-[#0b1524] p-3.5 text-slate-100 shadow-lg">
      {/* Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div className="flex items-center gap-2">
          <Compass size={18} className="text-sky-400" />
          <div>
            <h3 className="text-sm font-black tracking-wide text-sky-200">
              Battleship 10×10 · {wing === 'KID' ? 'Kid Admiral Wing' : 'Parlor Command'}
            </h3>
            <p className="text-[11px] text-slate-300">{statusLine}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-1 text-amber-200">
            <Trophy size={12} /> {stats.wins}W / {stats.losses}L
          </span>
          <button
            type="button"
            onClick={() => setCoachEnabled(c => !c)}
            className={`rounded-full border px-2.5 py-1 transition ${
              coachEnabled
                ? 'border-emerald-400 bg-emerald-600 text-white'
                : 'border-white/20 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            🎓 Coach: {coachEnabled ? 'ON' : 'OFF'}
          </button>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="rounded-full border border-white/20 px-2.5 py-1 hover:bg-white/10"
            >
              Back
            </button>
          )}
        </div>
      </div>

      {/* Optional Coach Guidance (OFF by default) */}
      {coachEnabled && (
        <div className="rounded-xl border border-emerald-400/40 bg-emerald-950/60 px-3 py-2 text-[11px] text-emerald-100">
          <strong className="text-emerald-300">🎓 Checkerboard Parity Strategy:</strong> Every ship is at least 2 squares long (Destroyer = 2). Firing on alternating checkerboard squares guarantees hitting every ship before sweeping adjacent neighbors!
        </div>
      )}

      {/* Setup Controls */}
      {phase === 'setup' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/25 p-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setHorizontal(h => !h)}
              className="inline-flex items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-900/40 px-2.5 py-1.5 font-bold text-sky-200"
            >
              <RotateCw size={12} /> {horizontal ? 'Horizontal' : 'Vertical'}
            </button>
            <button
              type="button"
              onClick={() => {
                setPlayerShips(randomFleetPlacement());
                playSonarSfx('ping');
                setStatusLine('Fleet randomized. Tap Launch Battle when ready.');
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/5 px-2.5 py-1.5 font-bold"
            >
              <Shuffle size={12} /> Auto-Deploy
            </button>
            <button
              type="button"
              onClick={() => {
                setPlayerShips([]);
                setStatusLine('Tap cells on Your Fleet grid to place Carrier (5) first.');
              }}
              className="rounded-lg border border-white/20 px-2.5 py-1.5 font-semibold opacity-80"
            >
              Clear Board
            </button>
          </div>
          <button
            type="button"
            disabled={playerShips.length < FLEET.length}
            onClick={startBattle}
            className="rounded-xl bg-emerald-500 px-4 py-1.5 font-black text-slate-950 shadow hover:bg-emerald-400 disabled:opacity-45"
          >
            Launch Battle ▶
          </button>
        </div>
      )}

      {phase === 'over' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs">
          <span className="font-black text-amber-200">
            {winner === 'player' ? '⚓ Naval Victory! All enemy ships sunk.' : '🌊 Fleet Lost — Re-deploy and strike back!'}
          </span>
          <button
            type="button"
            onClick={resetToSetup}
            className="rounded-xl bg-amber-400 px-3.5 py-1.5 font-black text-slate-950"
          >
            New Battle
          </button>
        </div>
      )}

      {/* Dual 10x10 Grids */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Enemy Sea Radar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="text-rose-300">🎯 Enemy Waters (Tap to Fire)</span>
            <span className="text-slate-300">Sunk: {enemySunkIds.size}/5</span>
          </div>
          <div className="rounded-xl border border-sky-500/30 bg-[#07111e] p-2">
            <div className="mb-1 grid grid-cols-11 gap-0.5 text-center font-mono text-[9px] text-slate-400">
              <span />
              {Array.from({ length: 10 }, (_, c) => (
                <span key={c}>{c + 1}</span>
              ))}
            </div>
            {ROW_LABELS.map((rLabel, r) => (
              <div key={rLabel} className="grid grid-cols-11 gap-0.5 mb-0.5">
                <span className="flex items-center justify-center font-mono text-[9px] font-bold text-slate-400">
                  {rLabel}
                </span>
                {Array.from({ length: 10 }, (_, c) => {
                  const idx = r * GRID_SIZE + c;
                  const shot = playerShots[idx];
                  const isParityHint = coachEnabled && phase === 'battle' && !shot && (r + c) % 2 === 0;
                  const revealedShip = phase === 'over' && enemyOccupied.has(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={phase !== 'battle' || Boolean(shot) || busyAi}
                      aria-label={`Target ${rLabel}${c + 1}`}
                      onClick={() => handlePlayerFire(idx)}
                      className={`aspect-square flex items-center justify-center rounded border text-[10px] font-black transition ${
                        shot === 'hit'
                          ? 'border-rose-300 bg-rose-600 text-white'
                          : shot === 'miss'
                            ? 'border-slate-500/40 bg-slate-800/80 text-slate-200'
                            : revealedShip
                              ? 'border-amber-400/60 bg-amber-500/30 text-amber-200'
                              : isParityHint
                                ? 'border-emerald-400/50 bg-emerald-900/30 hover:bg-emerald-700/40'
                                : 'border-sky-500/20 bg-sky-950/60 hover:bg-sky-800/50'
                      }`}
                    >
                      {shot === 'hit' ? '●' : shot === 'miss' ? '○' : revealedShip ? '■' : ''}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-1">
            {FLEET.map(f => (
              <span
                key={f.id}
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  enemySunkIds.has(f.id)
                    ? 'bg-rose-600/30 text-rose-200 line-through'
                    : 'bg-white/5 text-slate-300'
                }`}
              >
                {f.name} ({f.size})
              </span>
            ))}
          </div>
        </div>

        {/* Player Fleet Grid */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="inline-flex items-center gap-1 text-emerald-300">
              <Shield size={12} /> Your Fleet ({phase === 'setup' && nextShipToPlace ? `Place ${nextShipToPlace.name} · ${nextShipToPlace.size}` : `${5 - playerSunkIds.size}/5 Active`})
            </span>
            {phase !== 'setup' && (
              <button type="button" onClick={resetToSetup} className="text-[10px] text-sky-300 underline">
                Restart
              </button>
            )}
          </div>
          <div className="rounded-xl border border-emerald-500/25 bg-[#071316] p-2">
            <div className="mb-1 grid grid-cols-11 gap-0.5 text-center font-mono text-[9px] text-slate-400">
              <span />
              {Array.from({ length: 10 }, (_, c) => (
                <span key={c}>{c + 1}</span>
              ))}
            </div>
            {ROW_LABELS.map((rLabel, r) => (
              <div key={rLabel} className="grid grid-cols-11 gap-0.5 mb-0.5">
                <span className="flex items-center justify-center font-mono text-[9px] font-bold text-slate-400">
                  {rLabel}
                </span>
                {Array.from({ length: 10 }, (_, c) => {
                  const idx = r * GRID_SIZE + c;
                  const hasShip = playerOccupied.has(idx);
                  const aiShot = enemyShots[idx];
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={phase !== 'setup'}
                      aria-label={`Your grid ${rLabel}${c + 1}`}
                      onClick={() => handleSetupCellClick(idx)}
                      className={`aspect-square flex items-center justify-center rounded border text-[10px] font-black transition ${
                        aiShot === 'hit'
                          ? 'border-rose-300 bg-rose-600 text-white'
                          : aiShot === 'miss'
                            ? 'border-slate-500/40 bg-slate-800/80 text-slate-200'
                            : hasShip
                              ? 'border-emerald-400/70 bg-emerald-600/70 text-white'
                              : 'border-emerald-500/15 bg-slate-900/70 hover:bg-emerald-950/60'
                      }`}
                    >
                      {aiShot === 'hit' ? '✕' : aiShot === 'miss' ? '○' : hasShip ? '▬' : ''}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default BattleshipGame;
