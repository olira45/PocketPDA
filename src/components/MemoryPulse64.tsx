import React, { useEffect, useRef, useState } from 'react';
import { SpatialRoomShell } from './SpatialRoomShell';
import { Native64BitEngineStrip } from './Native64BitEngineStrip';
import { universalHighScores, type ArcadeWingV612 } from '../lib/arcade-scores-v612';

type PadId = 0 | 1 | 2 | 3;

const PADS: ReadonlyArray<{
  id: PadId; name: string; glyph: string; freq: number;
  base: string; lit: string; border: string; glow: string;
}> = [
  { id: 0, name: 'EMERALD', glyph: '◆', freq: 392.0, base: 'linear-gradient(145deg,#064e3b,#022c22)', lit: 'linear-gradient(145deg,#34d399,#10b981)', border: '#10b981', glow: 'rgba(52,211,153,.85)' },
  { id: 1, name: 'RUBY', glyph: '▲', freq: 329.63, base: 'linear-gradient(145deg,#7f1d1d,#450a0a)', lit: 'linear-gradient(145deg,#f87171,#ef4444)', border: '#ef4444', glow: 'rgba(248,113,113,.85)' },
  { id: 2, name: 'AMBER', glyph: '●', freq: 261.63, base: 'linear-gradient(145deg,#78350f,#451a03)', lit: 'linear-gradient(145deg,#fbbf24,#f59e0b)', border: '#f59e0b', glow: 'rgba(251,191,36,.85)' },
  { id: 3, name: 'SAPPHIRE', glyph: '■', freq: 196.0, base: 'linear-gradient(145deg,#1e3a8a,#172554)', lit: 'linear-gradient(145deg,#60a5fa,#3b82f6)', border: '#3b82f6', glow: 'rgba(96,165,250,.85)' },
];

export interface MemoryPulse64Props {
  onBack: () => void;
  wing?: ArcadeWingV612;
  muteAudio?: boolean;
}

export const MemoryPulse64: React.FC<MemoryPulse64Props> = ({
  onBack, wing = 'PARLOR', muteAudio = false,
}) => {
  const [sequence, setSequence] = useState<PadId[]>([]);
  const [playerIdx, setPlayerIdx] = useState(0);
  const [phase, setPhase] = useState<'IDLE' | 'WATCH' | 'YOUR_TURN' | 'GAME_OVER'>('IDLE');
  const [litPad, setLitPad] = useState<PadId | null>(null);
  const [missedPad, setMissedPad] = useState<PadId | null>(null);
  const [highScore, setHighScore] = useState(() => universalHighScores.getRecord(wing, 'memory-pulse-64').highScore);
  const audioRef = useRef<AudioContext | null>(null);
  const runIdRef = useRef(0);

  useEffect(() => () => { runIdRef.current++; }, []);

  const playTone = (freq: number, ms = 240, buzz = false) => {
    if (muteAudio || wing === 'CAR_DESK') return;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioRef.current) audioRef.current = new Ctx();
      const ctx = audioRef.current;
      if (ctx.state === 'suspended') void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = buzz ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.22, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + ms / 1000);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(); osc.stop(ctx.currentTime + ms / 1000);
    } catch { /* silent fallback */ }
  };

  const playSequence = async (seq: PadId[]) => {
    const myRun = ++runIdRef.current;
    setPhase('WATCH');
    setMissedPad(null);
    const stepMs = Math.max(180, 410 - seq.length * 14);
    const gapMs = Math.max(85, 155 - seq.length * 5);
    await new Promise((r) => setTimeout(r, 360));
    for (const id of seq) {
      if (runIdRef.current !== myRun) return;
      setLitPad(id);
      playTone(PADS[id].freq, stepMs);
      await new Promise((r) => setTimeout(r, stepMs));
      if (runIdRef.current !== myRun) return;
      setLitPad(null);
      await new Promise((r) => setTimeout(r, gapMs));
    }
    if (runIdRef.current === myRun) setPhase('YOUR_TURN');
  };

  const startGame = () => {
    const first = Math.floor(Math.random() * 4) as PadId;
    const seq: PadId[] = [first];
    setSequence(seq);
    setPlayerIdx(0);
    void playSequence(seq);
  };

  const handleTap = (id: PadId) => {
    if (phase !== 'YOUR_TURN') return;
    const expected = sequence[playerIdx];
    if (id !== expected) {
      playTone(110, 420, true);
      setMissedPad(expected);
      setPhase('GAME_OVER');
      return;
    }
    setLitPad(id);
    playTone(PADS[id].freq, 200);
    window.setTimeout(() => setLitPad((cur) => (cur === id ? null : cur)), 180);
    const next = playerIdx + 1;
    if (next === sequence.length) {
      const rec = universalHighScores.recordScore(wing, 'memory-pulse-64', sequence.length, sequence.length);
      setHighScore(rec.highScore);
      const expanded: PadId[] = [...sequence, Math.floor(Math.random() * 4) as PadId];
      setSequence(expanded);
      setPlayerIdx(0);
      void playSequence(expanded);
    } else {
      setPlayerIdx(next);
    }
  };

  const completedSteps = phase === 'GAME_OVER' ? Math.max(0, sequence.length - 1) : phase === 'IDLE' ? 0 : sequence.length;

  return (
    <SpatialRoomShell
      zIndexClass="z-50"
      backLabel="Games Parlor"
      breadcrumbs={['Home', 'W.E.D.N.E.S.D.A.Y.', 'Games', 'Memory Pulse 64']}
      title="Memory Pulse 64"
      subtitle="4-Color Tactile Pattern Memory · 64-Bit Acoustic"
      onBack={() => { runIdRef.current++; onBack(); }}
    >
      <div className="mx-auto max-w-lg space-y-3">
        <Native64BitEngineStrip subsystem="MEMORY PULSE 64 · 4-PAD SYNTH" lookupMs={0.3} ramMb={34.2} compact />

        <div className="rounded-2xl border-2 border-amber-500/60 bg-[#090d16] p-4 text-zinc-100 shadow-2xl">
          <div className="mb-3 flex items-center justify-between border-b border-amber-500/25 pb-2.5">
            <span className={`text-xs font-black tracking-wide ${phase === 'WATCH' ? 'text-amber-300' : phase === 'YOUR_TURN' ? 'text-emerald-400' : phase === 'GAME_OVER' ? 'text-rose-400' : 'text-zinc-200'}`}>
              {phase === 'IDLE' && 'TAP START TO WATCH THE 4-COLOR PATTERN'}
              {phase === 'WATCH' && 'WATCH THE PATTERN...'}
              {phase === 'YOUR_TURN' && `YOUR TURN · TAP ${playerIdx + 1} OF ${sequence.length}`}
              {phase === 'GAME_OVER' && `SLIPPED ON STEP ${sequence.length} · MISSED PAD LIT`}
            </span>
            <span className="rounded-full border border-amber-400/60 bg-amber-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-200">
              🏆 BEST: {String(highScore).padStart(2, '0')}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3.5">
            {PADS.map((p) => {
              const isLit = litPad === p.id;
              const isMiss = missedPad === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleTap(p.id)}
                  className="relative flex h-36 flex-col items-center justify-center rounded-2xl transition-all duration-75 active:translate-y-0.5"
                  style={{
                    background: isLit ? p.lit : p.base,
                    border: isLit || isMiss ? '3px solid #ffffff' : `2px solid ${p.border}`,
                    boxShadow: isLit
                      ? `0 0 34px 6px ${p.glow}, inset 0 2px 8px rgba(255,255,255,0.7)`
                      : isMiss
                        ? '0 0 24px 4px rgba(244,63,94,0.9)'
                        : '0 7px 0 #04060b, inset 0 1px 2px rgba(255,255,255,0.2)',
                    transform: isLit ? 'translateY(3px) scale(0.985)' : 'none',
                  }}
                >
                  <span className="absolute right-3 top-2.5 text-xs font-bold text-amber-200/70">{p.glyph}</span>
                  <span className={`text-2xl ${isLit ? 'text-[#090d16]' : 'text-white/90'}`}>{p.glyph}</span>
                  <span className={`mt-1 text-xs font-black tracking-widest ${isLit ? 'text-[#090d16]' : 'text-zinc-100'}`}>{p.name}</span>
                  <span className={`mt-0.5 font-mono text-[10px] ${isLit ? 'text-[#090d16]/80' : 'text-zinc-300/75'}`}>{Math.round(p.freq)} Hz</span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-[#121826] px-3.5 py-2.5 font-mono text-xs">
            <span>PATTERN: <strong className="text-emerald-400">{String(completedSteps).padStart(2, '0')}</strong></span>
            <span>🏆 HIGH SCORE: <strong className="text-amber-300">{String(highScore).padStart(2, '0')}</strong></span>
            <button
              type="button"
              onClick={startGame}
              className="rounded-lg border border-amber-400 bg-gradient-to-b from-amber-500 to-amber-700 px-4 py-1.5 font-sans text-xs font-black text-white shadow hover:brightness-110"
            >
              ▶ {phase === 'IDLE' ? 'START' : 'RESTART'}
            </button>
          </div>
        </div>
      </div>
    </SpatialRoomShell>
  );
};
export default MemoryPulse64;
