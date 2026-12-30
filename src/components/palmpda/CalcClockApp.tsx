import { useEffect, useRef, useState } from 'react';
import { Calculator, Clock, Delete, Pause, Play, RotateCcw, Timer } from 'lucide-react';

type Mode = 'calc' | 'timer' | 'stopwatch';

const KEYS = [
  'C', '(', ')', '÷',
  '7', '8', '9', '×',
  '4', '5', '6', '-',
  '1', '2', '3', '+',
  '0', '.', 'BS', '=',
];

const TIMER_PRESETS = [
  { label: '1m', seconds: 60 },
  { label: '5m', seconds: 300 },
  { label: '15m', seconds: 900 },
  { label: '25m', seconds: 1500 },
];

function safeEvalArithmetic(raw: string): string {
  const cleaned = raw.replace(/×/g, '*').replace(/÷/g, '/').trim();
  if (!cleaned) return '0';
  if (!/^[0-9+\-*/().\s]+$/.test(cleaned)) return 'Error';
  // Tokenize and parse with simple recursive descent (no eval/Function)
  const tokens = cleaned.match(/\d+(?:\.\d+)?|[+\-*/()]/g);
  if (!tokens) return 'Error';
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpr = (): number => {
    let val = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  };

  const parseTerm = (): number => {
    let val = parseFactor();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const rhs = parseFactor();
      if (op === '/' && rhs === 0) throw new Error('div0');
      val = op === '*' ? val * rhs : val / rhs;
    }
    return val;
  };

  const parseFactor = (): number => {
    const tok = peek();
    if (tok === '(') {
      consume();
      const inner = parseExpr();
      if (consume() !== ')') throw new Error('paren');
      return inner;
    }
    if (tok === '-') {
      consume();
      return -parseFactor();
    }
    if (tok === '+') {
      consume();
      return parseFactor();
    }
    if (!tok || !/^\d/.test(tok)) throw new Error('num');
    consume();
    return Number(tok);
  };

  try {
    const result = parseExpr();
    if (pos !== tokens.length || !Number.isFinite(result)) return 'Error';
    return String(Number(result.toPrecision(12)));
  } catch {
    return 'Error';
  }
}

function formatClock(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function CalcClockApp() {
  const [mode, setMode] = useState<Mode>('calc');
  const [expr, setExpr] = useState('');
  const [history, setHistory] = useState<string[]>([]);

  // Timer state
  const [timerInitial, setTimerInitial] = useState(300);
  const [timerLeft, setTimerLeft] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);

  // Stopwatch state
  const [swSeconds, setSwSeconds] = useState(0);
  const [swRunning, setSwRunning] = useState(false);
  const [laps, setLaps] = useState<number[]>([]);
  const timerDoneRef = useRef(false);

  useEffect(() => {
    if (!timerRunning) return;
    timerDoneRef.current = false;
    const id = window.setInterval(() => {
      setTimerLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          if (!timerDoneRef.current) {
            timerDoneRef.current = true;
            if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
              try {
                new Notification('Mark 8 PalmPDA Timer', { body: 'Timer finished.' });
              } catch {
                // ignore notification errors
              }
            }
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    if (!swRunning) return;
    const id = window.setInterval(() => setSwSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [swRunning]);

  const handleKey = (key: string) => {
    if (key === 'C') {
      setExpr('');
      return;
    }
    if (key === 'BS') {
      setExpr((e) => (e === 'Error' ? '' : e.slice(0, -1)));
      return;
    }
    if (key === '=') {
      const res = safeEvalArithmetic(expr);
      if (expr.trim() && res !== 'Error') {
        setHistory((h) => [`${expr} = ${res}`, ...h].slice(0, 6));
      }
      setExpr(res);
      return;
    }
    setExpr((e) => (e === 'Error' ? key : e + key));
  };

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="flex justify-center gap-2 rounded-2xl border border-white/10 bg-[#1f2530] p-2">
        {(
          [
            ['calc', 'Calc', Calculator],
            ['timer', 'Timer', Timer],
            ['stopwatch', 'Watch', Clock],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setMode(id)}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
              mode === id ? 'bg-emerald-400 text-slate-950' : 'text-white/75 hover:bg-white/10'
            }`}
          >
            <Icon size={13} /> {label}
          </button>
        ))}
      </div>

      {mode === 'calc' && (
        <div className="space-y-3">
          <div className="rounded-2xl border border-white/10 bg-[#0f131b] p-4 text-right">
            <div className="min-h-[18px] text-[11px] font-mono text-white/40">
              {history[0] ?? 'Ready'}
            </div>
            <div className="mt-1 truncate font-mono text-3xl font-bold text-white">
              {expr || '0'}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {KEYS.map((key) => {
              const isOp = ['+', '-', '×', '÷', '='].includes(key);
              const isClear = key === 'C';
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleKey(key)}
                  className={`flex h-14 items-center justify-center rounded-xl text-base font-semibold transition active:scale-95 ${
                    key === '='
                      ? 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
                      : isOp
                        ? 'bg-[#2a384c] text-emerald-200 hover:bg-[#35465e]'
                        : isClear
                          ? 'bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
                          : 'border border-white/10 bg-[#1f2530] text-white hover:bg-[#28303e]'
                  }`}
                >
                  {key === 'BS' ? <Delete size={18} /> : key}
                </button>
              );
            })}
          </div>

          {history.length > 0 && (
            <div className="rounded-2xl border border-white/10 bg-[#1f2530] p-3">
              <div className="mb-1.5 text-[11px] font-medium text-white/50">History</div>
              <div className="space-y-1 font-mono text-xs text-white/80">
                {history.map((item, i) => (
                  <div key={`${item}-${i}`}>{item}</div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {mode === 'timer' && (
        <div className="space-y-5 rounded-2xl border border-white/10 bg-[#1f2530] p-6 text-center">
          <div className="flex flex-wrap justify-center gap-2">
            {TIMER_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setTimerInitial(p.seconds);
                  setTimerLeft(p.seconds);
                }}
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  timerInitial === p.seconds
                    ? 'bg-emerald-400 text-slate-950'
                    : 'bg-white/10 text-white/80 hover:bg-white/15'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="font-mono text-5xl font-bold tracking-tight text-white">
            {formatClock(timerLeft)}
          </div>
          {timerLeft === 0 && (
            <div className="text-xs font-semibold text-emerald-300">Time is up.</div>
          )}
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (timerLeft === 0) setTimerLeft(timerInitial);
                setTimerRunning((r) => !r);
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-300"
            >
              {timerRunning ? <Pause size={15} /> : <Play size={15} />}
              {timerRunning ? 'Pause' : 'Start'}
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setTimerLeft(timerInitial);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm text-white/85 hover:bg-white/10"
            >
              <RotateCcw size={14} /> Reset
            </button>
          </div>
        </div>
      )}

      {mode === 'stopwatch' && (
        <div className="space-y-5 rounded-2xl border border-white/10 bg-[#1f2530] p-6 text-center">
          <div className="font-mono text-5xl font-bold tracking-tight text-white">
            {formatClock(swSeconds)}
          </div>
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={() => setSwRunning((r) => !r)}
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-300"
            >
              {swRunning ? <Pause size={15} /> : <Play size={15} />}
              {swRunning ? 'Pause' : 'Start'}
            </button>
            <button
              type="button"
              onClick={() => setLaps((l) => [swSeconds, ...l].slice(0, 8))}
              disabled={swSeconds === 0}
              className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm text-white/85 hover:bg-white/10 disabled:opacity-40"
            >
              Lap
            </button>
            <button
              type="button"
              onClick={() => {
                setSwRunning(false);
                setSwSeconds(0);
                setLaps([]);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm text-white/85 hover:bg-white/10"
            >
              <RotateCcw size={14} /> Reset
            </button>
          </div>
          {laps.length > 0 && (
            <div className="space-y-1 border-t border-white/10 pt-3 font-mono text-xs text-white/75">
              {laps.map((sec, i) => (
                <div key={`${sec}-${i}`} className="flex justify-between px-4">
                  <span>Lap {laps.length - i}</span>
                  <span>{formatClock(sec)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
