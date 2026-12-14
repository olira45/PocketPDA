import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeftRight,
  Calculator,
  Clock,
  Flag,
  Globe,
  Pause,
  Play,
  RotateCcw,
  Timer,
} from 'lucide-react';

// Safe recursive-descent mathematical expression evaluator (no eval/Function)
function evaluateMathExpression(expr: string): number {
  const tokens: string[] = [];
  let i = 0;
  const cleaned = expr.replace(/\s+/g, '');

  while (i < cleaned.length) {
    const ch = cleaned[i];
    if (/[0-9.]/.test(ch)) {
      let num = '';
      while (i < cleaned.length && /[0-9.]/.test(cleaned[i])) {
        num += cleaned[i++];
      }
      tokens.push(num);
    } else if (/[a-zA-Z]/.test(ch)) {
      let ident = '';
      while (i < cleaned.length && /[a-zA-Z]/.test(cleaned[i])) {
        ident += cleaned[i++];
      }
      tokens.push(ident.toLowerCase());
    } else if ('+-*/^()%'.includes(ch)) {
      tokens.push(ch);
      i++;
    } else {
      throw new Error('Invalid character');
    }
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpression = (): number => {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parsePower();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parsePower();
      if (op === '/' && right === 0) throw new Error('Division by zero');
      left = op === '*' ? left * right : left / right;
    }
    return left;
  };

  const parsePower = (): number => {
    const base = parseUnary();
    if (peek() === '^') {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number => {
    if (peek() === '-') {
      consume();
      return -parseUnary();
    }
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    const tok = peek();
    if (!tok) throw new Error('Unexpected end');

    if (tok === '(') {
      consume();
      const val = parseExpression();
      if (consume() !== ')') throw new Error('Missing )');
      return val;
    }

    if (tok === 'pi') {
      consume();
      return Math.PI;
    }
    if (tok === 'e') {
      consume();
      return Math.E;
    }

    if (['sin', 'cos', 'tan', 'sqrt', 'log', 'ln', 'abs'].includes(tok)) {
      const fn = consume();
      if (consume() !== '(') throw new Error('Expected (');
      const arg = parseExpression();
      if (consume() !== ')') throw new Error('Expected )');
      switch (fn) {
        case 'sin':
          return Math.sin((arg * Math.PI) / 180);
        case 'cos':
          return Math.cos((arg * Math.PI) / 180);
        case 'tan':
          return Math.tan((arg * Math.PI) / 180);
        case 'sqrt':
          if (arg < 0) throw new Error('Negative root');
          return Math.sqrt(arg);
        case 'log':
          return Math.log10(arg);
        case 'ln':
          return Math.log(arg);
        case 'abs':
          return Math.abs(arg);
      }
    }

    const num = Number(consume());
    if (Number.isNaN(num)) throw new Error('Invalid number');
    if (peek() === '%') {
      consume();
      return num / 100;
    }
    return num;
  };

  const value = parseExpression();
  if (pos !== tokens.length) throw new Error('Unexpected token');
  if (!Number.isFinite(value)) throw new Error('Overflow');
  return value;
}

function playOfflineChime() {
  try {
    const ctx = new AudioContext();
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.16, now + i * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.5);
    });
  } catch {
    // Ignore Web Audio restriction
  }
}

type UnitCategory = 'length' | 'weight' | 'temperature' | 'volume' | 'data' | 'speed';

const UNIT_DEFS: Record<
  Exclude<UnitCategory, 'temperature'>,
  Array<{id: string; label: string; toBase: number}>
> = {
  length: [
    {id: 'm', label: 'Meters (m)', toBase: 1},
    {id: 'km', label: 'Kilometers (km)', toBase: 1000},
    {id: 'cm', label: 'Centimeters (cm)', toBase: 0.01},
    {id: 'in', label: 'Inches (in)', toBase: 0.0254},
    {id: 'ft', label: 'Feet (ft)', toBase: 0.3048},
    {id: 'yd', label: 'Yards (yd)', toBase: 0.9144},
    {id: 'mi', label: 'Miles (mi)', toBase: 1609.344},
  ],
  weight: [
    {id: 'kg', label: 'Kilograms (kg)', toBase: 1},
    {id: 'g', label: 'Grams (g)', toBase: 0.001},
    {id: 'lb', label: 'Pounds (lb)', toBase: 0.45359237},
    {id: 'oz', label: 'Ounces (oz)', toBase: 0.0283495231},
  ],
  volume: [
    {id: 'l', label: 'Liters (L)', toBase: 1},
    {id: 'ml', label: 'Milliliters (mL)', toBase: 0.001},
    {id: 'gal', label: 'US Gallons (gal)', toBase: 3.785411784},
    {id: 'cup', label: 'US Cups', toBase: 0.2365882365},
    {id: 'floz', label: 'Fluid Ounces (fl oz)', toBase: 0.0295735296},
  ],
  data: [
    {id: 'mb', label: 'Megabytes (MB)', toBase: 1},
    {id: 'kb', label: 'Kilobytes (KB)', toBase: 1 / 1024},
    {id: 'gb', label: 'Gigabytes (GB)', toBase: 1024},
    {id: 'tb', label: 'Terabytes (TB)', toBase: 1024 * 1024},
  ],
  speed: [
    {id: 'mph', label: 'Miles/hour (mph)', toBase: 0.44704},
    {id: 'kph', label: 'Km/hour (km/h)', toBase: 1 / 3.6},
    {id: 'mps', label: 'Meters/sec (m/s)', toBase: 1},
    {id: 'knot', label: 'Knots (kn)', toBase: 0.514444},
  ],
};

const WORLD_CITIES = [
  {city: 'Los Angeles', region: 'United States', tz: 'America/Los_Angeles'},
  {city: 'New York', region: 'United States', tz: 'America/New_York'},
  {city: 'London', region: 'United Kingdom', tz: 'Europe/London'},
  {city: 'Jerusalem', region: 'Israel', tz: 'Asia/Jerusalem'},
  {city: 'Tokyo', region: 'Japan', tz: 'Asia/Tokyo'},
  {city: 'Sydney', region: 'Australia', tz: 'Australia/Sydney'},
  {city: 'UTC', region: 'Universal Time', tz: 'UTC'},
];

export interface ToolboxCommandTrigger {
  id: number;
  tool: 'calc' | 'units' | 'timer' | 'clock';
  timerSec?: number;
  autoStartTimer?: boolean;
  autoStartStopwatch?: boolean;
}

interface ToolboxModuleProps {
  commandTrigger?: ToolboxCommandTrigger | null;
}

export const ToolboxModule: React.FC<ToolboxModuleProps> = ({commandTrigger}) => {
  const [tool, setTool] = useState<'calc' | 'units' | 'timer' | 'clock'>('calc');
  const handledTriggerIdRef = useRef<number | null>(null);

  // Calculator state
  const [expr, setExpr] = useState('');
  const [calcOutput, setCalcOutput] = useState('0');
  const [calcError, setCalcError] = useState<string | null>(null);
  const [history, setHistory] = useState<Array<{expr: string; result: string}>>([]);

  // Converter state
  const [unitCat, setUnitCat] = useState<UnitCategory>('length');
  const [fromUnit, setFromUnit] = useState('mi');
  const [toUnit, setToUnit] = useState('km');
  const [unitInput, setUnitInput] = useState('1');

  // Timer & Stopwatch state
  const [timerSec, setTimerSec] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [swMs, setSwMs] = useState(0);
  const [swRunning, setSwRunning] = useState(false);
  const [laps, setLaps] = useState<number[]>([]);
  const swStartRef = useRef(0);

  // World Clock tick
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!commandTrigger || handledTriggerIdRef.current === commandTrigger.id) return;
    handledTriggerIdRef.current = commandTrigger.id;
    setTool(commandTrigger.tool);
    if (typeof commandTrigger.timerSec === 'number') {
      setTimerSec(commandTrigger.timerSec);
    }
    if (commandTrigger.autoStartTimer) {
      setTimerRunning(true);
    }
    if (commandTrigger.autoStartStopwatch) {
      setSwMs(0);
      setLaps([]);
      setSwRunning(true);
    }
  }, [commandTrigger]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setTimerSec((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          playOfflineChime();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    if (!swRunning) return;
    swStartRef.current = performance.now() - swMs;
    const id = setInterval(() => {
      setSwMs(performance.now() - swStartRef.current);
    }, 45);
    return () => clearInterval(id);
  }, [swRunning]);

  const handleCalcEval = () => {
    if (!expr.trim()) return;
    try {
      const val = evaluateMathExpression(expr);
      const formatted = Number(val.toPrecision(12)).toString();
      setCalcOutput(formatted);
      setCalcError(null);
      setHistory((prev) => [{expr, result: formatted}, ...prev].slice(0, 12));
    } catch {
      setCalcError('Check expression syntax');
    }
  };

  const handleCategoryChange = (next: UnitCategory) => {
    setUnitCat(next);
    if (next === 'temperature') {
      setFromUnit('f');
      setToUnit('c');
    } else {
      const defs = UNIT_DEFS[next];
      setFromUnit(defs[0].id);
      setToUnit(defs[1]?.id ?? defs[0].id);
    }
  };

  const convertedValue = useMemo(() => {
    const n = parseFloat(unitInput);
    if (Number.isNaN(n)) return '—';
    if (unitCat === 'temperature') {
      let c = n;
      if (fromUnit === 'f') c = ((n - 32) * 5) / 9;
      if (fromUnit === 'k') c = n - 273.15;
      let out = c;
      if (toUnit === 'f') out = (c * 9) / 5 + 32;
      if (toUnit === 'k') out = c + 273.15;
      return Number(out.toFixed(4)).toString();
    }
    const defs = UNIT_DEFS[unitCat];
    const fDef = defs.find((d) => d.id === fromUnit);
    const tDef = defs.find((d) => d.id === toUnit);
    if (!fDef || !tDef) return '—';
    const base = n * fDef.toBase;
    const res = base / tDef.toBase;
    return Number(res.toPrecision(8)).toString();
  }, [unitCat, fromUnit, toUnit, unitInput]);

  const formatTimer = (s: number) => {
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  };

  const formatStopwatch = (ms: number) => {
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    const cs = Math.floor((ms % 1000) / 10);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
  };

  const unitOptions =
    unitCat === 'temperature'
      ? [
          {id: 'f', label: 'Fahrenheit (°F)'},
          {id: 'c', label: 'Celsius (°C)'},
          {id: 'k', label: 'Kelvin (K)'},
        ]
      : UNIT_DEFS[unitCat];

  return (
    <div className="space-y-6">
      {/* Instrument Selector */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 p-1">
        {(
          [
            {id: 'calc', label: 'Calculator', icon: Calculator},
            {id: 'units', label: 'Unit Converter', icon: ArrowLeftRight},
            {id: 'timer', label: 'Timer & Stopwatch', icon: Timer},
            {id: 'clock', label: 'World Clock', icon: Globe},
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTool(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tool === item.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* 1. Scientific Calculator */}
      {tool === 'calc' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 lg:col-span-7 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-right">
              <input
                type="text"
                value={expr}
                onChange={(e) => setExpr(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCalcEval()}
                placeholder="Type or tap expression (e.g., sqrt(144) + 18*2)"
                className="w-full bg-transparent text-right font-mono text-sm text-slate-500 dark:text-slate-400 focus:outline-none"
              />
              <div className="mt-2 font-mono text-3xl font-semibold text-slate-900 dark:text-white tabular-nums truncate">
                {calcOutput}
              </div>
              {calcError && (
                <div className="mt-1 text-xs text-red-600 dark:text-red-400">{calcError}</div>
              )}
            </div>

            <div className="grid grid-cols-5 gap-2">
              {[
                'sin(', 'cos(', 'tan(', 'sqrt(', '^',
                '(', ')', 'pi', 'log(', 'C',
                '7', '8', '9', '/', '⌫',
                '4', '5', '6', '*', '%',
                '1', '2', '3', '-', 'ln(',
                '0', '.', 'e', '+', '=',
              ].map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    if (key === 'C') {
                      setExpr('');
                      setCalcOutput('0');
                      setCalcError(null);
                    } else if (key === '⌫') {
                      setExpr((prev) => prev.slice(0, -1));
                    } else if (key === '=') {
                      handleCalcEval();
                    } else {
                      setExpr((prev) => prev + key);
                    }
                  }}
                  className={`h-12 rounded-xl font-mono text-sm font-semibold transition-colors cursor-pointer ${
                    key === '='
                      ? 'bg-blue-600 text-white hover:bg-blue-700'
                      : key === 'C' || key === '⌫'
                        ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white hover:bg-slate-300 dark:hover:bg-slate-700'
                        : 'border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {key}
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-5 lg:col-span-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Calculation Tape
              </h3>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => setHistory([])}
                  className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {history.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  Evaluated formulas appear here (degrees mode for trig).
                </p>
              ) : (
                history.map((h, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setExpr(h.result)}
                    className="block w-full py-2.5 text-right hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded cursor-pointer"
                  >
                    <div className="font-mono text-xs text-slate-500 dark:text-slate-400 truncate">
                      {h.expr}
                    </div>
                    <div className="font-mono text-base font-semibold text-slate-900 dark:text-white tabular-nums">
                      = {h.result}
                    </div>
                  </button>
                ))
              )}
            </div>
          </section>
        </div>
      )}

      {/* 2. Unit Converter */}
      {tool === 'units' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 max-w-2xl space-y-5">
          <div className="flex flex-wrap gap-1.5">
            {(['length', 'weight', 'temperature', 'volume', 'speed', 'data'] as UnitCategory[]).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryChange(cat)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize cursor-pointer ${
                    unitCat === cat
                      ? 'bg-slate-900 dark:bg-blue-600 text-white'
                      : 'border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {cat}
                </button>
              ),
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                From
              </label>
              <select
                value={fromUnit}
                onChange={(e) => setFromUnit(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:outline-none"
              >
                {unitOptions.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
              <input
                type="number"
                value={unitInput}
                onChange={(e) => setUnitInput(e.target.value)}
                className="h-12 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 font-mono text-xl font-semibold text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400">
                To
              </label>
              <select
                value={toUnit}
                onChange={(e) => setToUnit(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-sm text-slate-900 dark:text-white focus:outline-none"
              >
                {unitOptions.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
              <div className="flex h-12 items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900 px-3.5 font-mono text-xl font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                {convertedValue}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const prevFrom = fromUnit;
              setFromUnit(toUnit);
              setToUnit(prevFrom);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            Swap Units
          </button>
        </section>
      )}

      {/* 3. Focus Timer & Stopwatch */}
      {tool === 'timer' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-5">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Focus & Pomodoro Timer
            </h3>
            <div className="py-4 text-center font-mono text-5xl font-semibold tracking-tight text-slate-900 dark:text-white tabular-nums">
              {formatTimer(timerSec)}
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {[5, 15, 25, 45].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerSec(mins * 60);
                  }}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-mono text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {mins}m
                </button>
              ))}
            </div>
            <div className="flex justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setTimerRunning((r) => !r)}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-medium text-white hover:bg-blue-700 cursor-pointer"
              >
                {timerRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {timerRunning ? 'Pause' : 'Start'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setTimerSec(25 * 60);
                }}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Reset
              </button>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] p-6 space-y-5">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Precision Stopwatch
            </h3>
            <div className="py-4 text-center font-mono text-5xl font-semibold tracking-tight text-slate-900 dark:text-white tabular-nums">
              {formatStopwatch(swMs)}
            </div>
            <div className="flex justify-center gap-3">
              <button
                type="button"
                onClick={() => setSwRunning((r) => !r)}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-slate-900 dark:bg-blue-600 px-6 text-sm font-medium text-white hover:opacity-90 cursor-pointer"
              >
                {swRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {swRunning ? 'Stop' : 'Start'}
              </button>
              <button
                type="button"
                disabled={!swRunning}
                onClick={() => setLaps((prev) => [swMs, ...prev])}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-sm font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
              >
                <Flag className="h-4 w-4" />
                Lap
              </button>
              <button
                type="button"
                onClick={() => {
                  setSwRunning(false);
                  setSwMs(0);
                  setLaps([]);
                }}
                className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>

            {laps.length > 0 && (
              <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 border-t border-slate-100 dark:border-slate-800 pt-2">
                {laps.map((lap, idx) => (
                  <div
                    key={idx}
                    className="flex justify-between py-1.5 font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums"
                  >
                    <span>Lap {laps.length - idx}</span>
                    <span>{formatStopwatch(lap)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* 4. World Clock */}
      {tool === 'clock' && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] divide-y divide-slate-100 dark:divide-slate-800/80">
          {WORLD_CITIES.map((item) => {
            const timeStr = new Intl.DateTimeFormat([], {
              timeZone: item.tz,
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            }).format(now);
            const dateStr = new Intl.DateTimeFormat([], {
              timeZone: item.tz,
              weekday: 'short',
              month: 'short',
              day: 'numeric',
            }).format(now);
            return (
              <div
                key={item.tz}
                className="flex items-center justify-between gap-4 px-5 py-4"
              >
                <div className="flex items-center gap-3">
                  <Clock className="h-4 w-4 text-slate-400 shrink-0" />
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {item.city}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {item.region} · {dateStr}
                    </div>
                  </div>
                </div>
                <div className="font-mono text-lg font-semibold text-slate-900 dark:text-white tabular-nums">
                  {timeStr}
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
};
