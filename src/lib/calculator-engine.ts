// Zero-eval high-precision calculator engine supporting Standard (exact base-10 decimal),
// Scientific, Graphing, Engineering (Complex, 2x2/3x3 Matrix, 3D Vectors, Quick Solvers, Units),
// Business/Financial (TVM, Compound, Margin vs Markup, Break-Even, ROI), and Programmer modes.

// =========================================================================
// 1. Exact Base-10 Decimal Helper (eliminates 0.1 + 0.2 drift cleanly)
// =========================================================================

interface ScaledDec {
  coeff: bigint;
  scale: number;
}

function parseScaledDecimal(token: string): ScaledDec | null {
  if (!/^-?\d+(?:\.\d+)?$/.test(token)) return null;
  const neg = token.startsWith('-');
  const abs = neg ? token.slice(1) : token;
  const dot = abs.indexOf('.');
  if (dot < 0) {
    return { coeff: BigInt(token), scale: 0 };
  }
  const intPart = abs.slice(0, dot);
  const fracPart = abs.slice(dot + 1);
  const coeff = BigInt(`${intPart}${fracPart}`);
  return { coeff: neg ? -coeff : coeff, scale: fracPart.length };
}

function scaledToNumber(d: ScaledDec): number {
  if (d.scale === 0) return Number(d.coeff);
  const neg = d.coeff < 0n;
  const absStr = (neg ? -d.coeff : d.coeff).toString().padStart(d.scale + 1, '0');
  const split = absStr.length - d.scale;
  const raw = `${neg ? '-' : ''}${absStr.slice(0, split)}.${absStr.slice(split)}`;
  return Number(raw);
}

function formatScaledDecimal(d: ScaledDec): string {
  if (d.scale === 0) return d.coeff.toString();
  const neg = d.coeff < 0n;
  const absStr = (neg ? -d.coeff : d.coeff).toString().padStart(d.scale + 1, '0');
  const split = absStr.length - d.scale;
  const intStr = absStr.slice(0, split);
  const fracStr = absStr.slice(split).replace(/0+$/, '');
  return `${neg ? '-' : ''}${intStr}${fracStr ? `.${fracStr}` : ''}`;
}

function decAdd(a: ScaledDec, b: ScaledDec): ScaledDec {
  const s = Math.max(a.scale, b.scale);
  const ca = a.coeff * 10n ** BigInt(s - a.scale);
  const cb = b.coeff * 10n ** BigInt(s - b.scale);
  return { coeff: ca + cb, scale: s };
}

function decSub(a: ScaledDec, b: ScaledDec): ScaledDec {
  return decAdd(a, { coeff: -b.coeff, scale: b.scale });
}

function decMul(a: ScaledDec, b: ScaledDec): ScaledDec {
  return { coeff: a.coeff * b.coeff, scale: a.scale + b.scale };
}

function decDiv(a: ScaledDec, b: ScaledDec): ScaledDec | null {
  if (b.coeff === 0n) return null;
  const extraScale = 14;
  const num = a.coeff * 10n ** BigInt(extraScale + b.scale - a.scale >= 0 ? extraScale + b.scale - a.scale : 0);
  const den =
    extraScale + b.scale - a.scale >= 0
      ? b.coeff
      : b.coeff * 10n ** BigInt(-(extraScale + b.scale - a.scale));
  return { coeff: num / den, scale: extraScale };
}

export function formatCleanNumber(n: number): string {
  if (!Number.isFinite(n)) return 'Error';
  if (Object.is(n, -0) || Math.abs(n) < 1e-13) return '0';
  const rounded = Number(n.toPrecision(12));
  return String(rounded);
}

export function formatEngNotation(n: number): string {
  if (!Number.isFinite(n) || n === 0) return '0 × 10⁰';
  const sign = n < 0 ? -1 : 1;
  const abs = Math.abs(n);
  const exp3 = Math.floor(Math.log10(abs) / 3) * 3;
  const mant = sign * (abs / Math.pow(10, exp3));
  return `${Number(mant.toPrecision(6))}e${exp3 >= 0 ? `+${exp3}` : exp3}`;
}

export function toMixedFraction(val: number): string {
  if (!Number.isFinite(val)) return 'NaN';
  if (Math.abs(val - Math.round(val)) < 1e-10) return String(Math.round(val));
  const sign = val < 0 ? '-' : '';
  const x = Math.abs(val);
  let h1 = 1, h2 = 0, k1 = 0, k2 = 1;
  let b = x;
  for (let i = 0; i < 18; i++) {
    const a = Math.floor(b);
    const auxH = h1;
    h1 = a * h1 + h2;
    h2 = auxH;
    const auxK = k1;
    k1 = a * k1 + k2;
    k2 = auxK;
    if (k1 > 10000) return `${sign}${x}`;
    const frac = b - a;
    if (frac < 1e-10 || Math.abs(x - h1 / k1) < 1e-9) break;
    b = 1 / frac;
  }
  return `${sign}${h1}/${k1}`;
}

// =========================================================================
// 2. Recursive-Descent Mathematical Parser (Zero eval)
// =========================================================================

type Token =
  | { type: 'num'; raw: string; val: number; dec: ScaledDec | null }
  | { type: 'ident'; name: string }
  | { type: 'op'; op: string }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'comma' };

function tokenizeMath(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const src = input.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, 'pi');
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/\d/.test(ch) || (ch === '.' && /\d/.test(src[i + 1] || ''))) {
      let end = i + 1;
      while (end < src.length && /[\d.]/.test(src[end])) end++;
      if ((src[end] === 'e' || src[end] === 'E') && /[+-]?\d/.test(src.slice(end + 1))) {
        end++;
        if (src[end] === '+' || src[end] === '-') end++;
        while (end < src.length && /\d/.test(src[end])) end++;
      }
      const raw = src.slice(i, end);
      tokens.push({ type: 'num', raw, val: Number(raw), dec: parseScaledDecimal(raw) });
      i = end;
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let end = i + 1;
      while (end < src.length && /[a-zA-Z0-9_]/.test(src[end])) end++;
      tokens.push({ type: 'ident', name: src.slice(i, end) });
      i = end;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma' });
      i++;
      continue;
    }
    if ('+-*/^%!'.includes(ch)) {
      tokens.push({ type: 'op', op: ch });
      i++;
      continue;
    }
    throw new Error(`Unexpected symbol "${ch}"`);
  }
  return tokens;
}

function factorial(n: number): number {
  if (!Number.isFinite(n) || n < 0 || Math.floor(n) !== n || n > 170) {
    throw new Error('Factorial requires integer 0..170');
  }
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

function comb(n: number, r: number): number {
  if (n < 0 || r < 0 || r > n || Math.floor(n) !== n || Math.floor(r) !== r) {
    throw new Error('Invalid nCr domain');
  }
  return factorial(n) / (factorial(r) * factorial(n - r));
}

function perm(n: number, r: number): number {
  if (n < 0 || r < 0 || r > n || Math.floor(n) !== n || Math.floor(r) !== r) {
    throw new Error('Invalid nPr domain');
  }
  return factorial(n) / factorial(n - r);
}

export interface EvalResult {
  value: number;
  formatted: string;
}

interface InternalVal {
  num: number;
  dec: ScaledDec | null;
}

export function evaluateMathExpression(
  expression: string,
  options?: { deg?: boolean; ans?: number; x?: number }
): EvalResult {
  const trimmed = expression.trim();
  if (!trimmed) throw new Error('Enter an expression');
  const tokens = tokenizeMath(trimmed);
  const deg = Boolean(options?.deg);
  const toRad = (v: number) => (deg ? (v * Math.PI) / 180 : v);
  const fromRad = (v: number) => (deg ? (v * 180) / Math.PI : v);
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const wrap = (num: number, dec: ScaledDec | null = null): InternalVal => ({ num, dec });

  const parseExpr = (): InternalVal => parseAddSub();

  const parseAddSub = (): InternalVal => {
    let left = parseMulDiv();
    while (peek()?.type === 'op' && ((peek() as { op: string }).op === '+' || (peek() as { op: string }).op === '-')) {
      const op = (consume() as { op: string }).op;
      const right = parseMulDiv();
      if (left.dec && right.dec) {
        const decRes = op === '+' ? decAdd(left.dec, right.dec) : decSub(left.dec, right.dec);
        left = wrap(scaledToNumber(decRes), decRes);
      } else {
        left = wrap(op === '+' ? left.num + right.num : left.num - right.num);
      }
    }
    return left;
  };

  const parseMulDiv = (): InternalVal => {
    let left = parsePower();
    while (
      peek()?.type === 'op' &&
      ['*', '/', '%'].includes((peek() as { op: string }).op)
    ) {
      const op = (consume() as { op: string }).op;
      const right = parsePower();
      if (op === '/') {
        if (right.num === 0) throw new Error('Division by zero');
        if (left.dec && right.dec) {
          const d = decDiv(left.dec, right.dec);
          if (d) {
            left = wrap(scaledToNumber(d), d);
            continue;
          }
        }
        left = wrap(left.num / right.num);
      } else if (op === '*') {
        if (left.dec && right.dec) {
          const d = decMul(left.dec, right.dec);
          left = wrap(scaledToNumber(d), d);
        } else {
          left = wrap(left.num * right.num);
        }
      } else {
        if (right.num === 0) throw new Error('Modulo by zero');
        left = wrap(left.num % right.num);
      }
    }
    return left;
  };

  const parsePower = (): InternalVal => {
    const base = parseUnary();
    if (peek()?.type === 'op' && (peek() as { op: string }).op === '^') {
      consume();
      const exp = parsePower();
      return wrap(Math.pow(base.num, exp.num));
    }
    return base;
  };

  const parseUnary = (): InternalVal => {
    if (peek()?.type === 'op' && ((peek() as { op: string }).op === '-' || (peek() as { op: string }).op === '+')) {
      const op = (consume() as { op: string }).op;
      const inner = parseUnary();
      if (op === '-') {
        return wrap(-inner.num, inner.dec ? { coeff: -inner.dec.coeff, scale: inner.dec.scale } : null);
      }
      return inner;
    }
    return parsePostfix();
  };

  const parsePostfix = (): InternalVal => {
    let node = parsePrimary();
    while (peek()?.type === 'op' && (peek() as { op: string }).op === '!') {
      consume();
      node = wrap(factorial(node.num));
    }
    return node;
  };

  const parsePrimary = (): InternalVal => {
    const tok = peek();
    if (!tok) throw new Error('Unexpected end of expression');
    if (tok.type === 'num') {
      consume();
      // Support implicit multiplication like 2pi or 2(x+1)
      const next = peek();
      if (next && (next.type === 'lparen' || next.type === 'ident')) {
        const right = parsePrimary();
        return wrap(tok.val * right.num);
      }
      return wrap(tok.val, tok.dec);
    }
    if (tok.type === 'lparen') {
      consume();
      const inner = parseExpr();
      const close = consume();
      if (!close || close.type !== 'rparen') throw new Error('Missing closing parenthesis');
      return inner;
    }
    if (tok.type === 'ident') {
      consume();
      const name = tok.name.toLowerCase();
      if (peek()?.type === 'lparen') {
        consume();
        const args: InternalVal[] = [];
        if (peek()?.type !== 'rparen') {
          args.push(parseExpr());
          while (peek()?.type === 'comma') {
            consume();
            args.push(parseExpr());
          }
        }
        const close = consume();
        if (!close || close.type !== 'rparen') throw new Error(`Missing ) after ${tok.name}`);
        const a0 = args[0]?.num ?? 0;
        const a1 = args[1]?.num ?? 0;
        switch (name) {
          case 'sin': return wrap(Math.sin(toRad(a0)));
          case 'cos': return wrap(Math.cos(toRad(a0)));
          case 'tan': return wrap(Math.tan(toRad(a0)));
          case 'asin': return wrap(fromRad(Math.asin(a0)));
          case 'acos': return wrap(fromRad(Math.acos(a0)));
          case 'atan': return wrap(fromRad(Math.atan(a0)));
          case 'sinh': return wrap(Math.sinh(a0));
          case 'cosh': return wrap(Math.cosh(a0));
          case 'tanh': return wrap(Math.tanh(a0));
          case 'log': return wrap(Math.log10(a0));
          case 'ln': return wrap(Math.log(a0));
          case 'sqrt': return wrap(Math.sqrt(a0));
          case 'cbrt': return wrap(Math.cbrt(a0));
          case 'nthroot': return wrap(Math.pow(a0, 1 / a1));
          case 'abs': return wrap(Math.abs(a0));
          case 'round': return wrap(Math.round(a0));
          case 'floor': return wrap(Math.floor(a0));
          case 'ceil': return wrap(Math.ceil(a0));
          case 'fact': return wrap(factorial(a0));
          case 'ncr': return wrap(comb(a0, a1));
          case 'npr': return wrap(perm(a0, a1));
          case 'pow': return wrap(Math.pow(a0, a1));
          default: throw new Error(`Unknown function "${tok.name}"`);
        }
      }

      if (name === 'pi') return wrap(Math.PI);
      if (name === 'e') return wrap(Math.E);
      if (name === 'c') return wrap(299792458, { coeff: 299792458n, scale: 0 });
      if (name === 'g') return wrap(9.80665, { coeff: 980665n, scale: 5 });
      if (name === 'ans') return wrap(options?.ans ?? 0);
      if (name === 'x') {
        if (typeof options?.x !== 'number') throw new Error('Variable x is available in Graphing mode');
        return wrap(options.x);
      }
      throw new Error(`Unknown constant "${tok.name}"`);
    }
    throw new Error('Malformed expression');
  };

  const out = parseExpr();
  if (pos < tokens.length) throw new Error('Unexpected trailing input');
  if (!Number.isFinite(out.num)) throw new Error('Result is undefined');

  const formatted = out.dec ? formatScaledDecimal(out.dec) : formatCleanNumber(out.num);
  return {
    value: out.dec ? Number(formatted) : Number(formatCleanNumber(out.num)),
    formatted,
  };
}

// =========================================================================
// 3. Graphing Sampler & Root/Intersection Finder
// =========================================================================

export function sampleGraphCurve(
  expr: string,
  xMin: number,
  xMax: number,
  steps = 160,
  deg = false
): Array<{ x: number; y: number | null }> {
  const pts: Array<{ x: number; y: number | null }> = [];
  if (!expr.trim()) return pts;
  const dx = (xMax - xMin) / steps;
  for (let i = 0; i <= steps; i++) {
    const x = xMin + i * dx;
    try {
      const r = evaluateMathExpression(expr, { deg, x });
      pts.push({ x, y: Math.abs(r.value) < 1e6 ? r.value : null });
    } catch {
      pts.push({ x, y: null });
    }
  }
  return pts;
}

function bisectZero(fn: (x: number) => number | null, a: number, b: number): number | null {
  let fa = fn(a);
  let fb = fn(b);
  if (fa === null || fb === null) return null;
  if (Math.abs(fa) < 1e-8) return a;
  if (Math.abs(fb) < 1e-8) return b;
  if (fa * fb > 0) return null;
  let lo = a;
  let hi = b;
  for (let i = 0; i < 28; i++) {
    const mid = (lo + hi) / 2;
    const fm = fn(mid);
    if (fm === null) return null;
    if (Math.abs(fm) < 1e-8) return mid;
    if (fa * fm <= 0) {
      hi = mid;
      fb = fm;
    } else {
      lo = mid;
      fa = fm;
    }
  }
  return (lo + hi) / 2;
}

export function analyzeGraphFeatures(
  expr1: string,
  expr2: string,
  xMin: number,
  xMax: number,
  deg = false
): { yIntercept: number | null; roots: number[]; intersections: Array<{ x: number; y: number }> } {
  const evalY = (expr: string) => (x: number): number | null => {
    try {
      const r = evaluateMathExpression(expr, { deg, x });
      return Math.abs(r.value) < 1e5 ? r.value : null;
    } catch {
      return null;
    }
  };

  const f1 = expr1.trim() ? evalY(expr1) : null;
  const f2 = expr2.trim() ? evalY(expr2) : null;

  const yIntercept = f1 ? f1(0) : null;
  const roots: number[] = [];
  const intersections: Array<{ x: number; y: number }> = [];

  const scanSteps = 120;
  const dx = (xMax - xMin) / scanSteps;
  if (f1) {
    for (let i = 0; i < scanSteps; i++) {
      const x1 = xMin + i * dx;
      const x2 = x1 + dx;
      const r = bisectZero(f1, x1, x2);
      if (r !== null && !roots.some(prev => Math.abs(prev - r) < 0.05)) {
        roots.push(Number(r.toFixed(4)));
      }
    }
  }
  if (f1 && f2) {
    const diff = (x: number): number | null => {
      const a = f1(x);
      const b = f2(x);
      return a !== null && b !== null ? a - b : null;
    };
    for (let i = 0; i < scanSteps; i++) {
      const x1 = xMin + i * dx;
      const x2 = x1 + dx;
      const ix = bisectZero(diff, x1, x2);
      if (ix !== null && !intersections.some(prev => Math.abs(prev.x - ix) < 0.05)) {
        const iy = f1(ix);
        if (iy !== null) {
          intersections.push({ x: Number(ix.toFixed(4)), y: Number(iy.toFixed(4)) });
        }
      }
    }
  }

  return {
    yIntercept: yIntercept !== null ? Number(yIntercept.toFixed(4)) : null,
    roots: roots.slice(0, 6),
    intersections: intersections.slice(0, 6),
  };
}

// =========================================================================
// 4. Engineering: Complex, Matrices (2x2 & 3x3), Vectors, Quick Solvers & Units
// =========================================================================

export interface ComplexNum {
  re: number;
  im: number;
}

export function complexOp(
  op: 'add' | 'sub' | 'mul' | 'div',
  a: ComplexNum,
  b: ComplexNum
): ComplexNum {
  if (op === 'add') return { re: a.re + b.re, im: a.im + b.im };
  if (op === 'sub') return { re: a.re - b.re, im: a.im - b.im };
  if (op === 'mul') {
    return {
      re: a.re * b.re - a.im * b.im,
      im: a.re * b.im + a.im * b.re,
    };
  }
  const denom = b.re * b.re + b.im * b.im;
  if (denom === 0) throw new Error('Complex division by zero');
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom,
  };
}

export function complexToPolar(z: ComplexNum): { r: number; thetaDeg: number } {
  return {
    r: Math.hypot(z.re, z.im),
    thetaDeg: (Math.atan2(z.im, z.re) * 180) / Math.PI,
  };
}

export function polarToComplex(r: number, thetaDeg: number): ComplexNum {
  const rad = (thetaDeg * Math.PI) / 180;
  return { re: r * Math.cos(rad), im: r * Math.sin(rad) };
}

export function matrixDet(m: number[][]): number {
  if (m.length === 2) {
    return m[0][0] * m[1][1] - m[0][1] * m[1][0];
  }
  if (m.length === 3) {
    return (
      m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
      m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
      m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0])
    );
  }
  throw new Error('Matrix must be 2x2 or 3x3');
}

export function matrixTranspose(m: number[][]): number[][] {
  return m[0].map((_, c) => m.map(row => row[c]));
}

export function matrixInverse(m: number[][]): number[][] {
  const det = matrixDet(m);
  if (Math.abs(det) < 1e-12) throw new Error('Matrix is singular (determinant = 0)');
  if (m.length === 2) {
    return [
      [m[1][1] / det, -m[0][1] / det],
      [-m[1][0] / det, m[0][0] / det],
    ];
  }
  const cofactors = [
    [
      m[1][1] * m[2][2] - m[1][2] * m[2][1],
      -(m[1][0] * m[2][2] - m[1][2] * m[2][0]),
      m[1][0] * m[2][1] - m[1][1] * m[2][0],
    ],
    [
      -(m[0][1] * m[2][2] - m[0][2] * m[2][1]),
      m[0][0] * m[2][2] - m[0][2] * m[2][0],
      -(m[0][0] * m[2][1] - m[0][1] * m[2][0]),
    ],
    [
      m[0][1] * m[1][2] - m[0][2] * m[1][1],
      -(m[0][0] * m[1][2] - m[0][2] * m[1][0]),
      m[0][0] * m[1][1] - m[0][1] * m[1][0],
    ],
  ];
  const adj = matrixTranspose(cofactors);
  return adj.map(row => row.map(v => v / det));
}

export function solveLinearSystem(a: number[][], b: number[]): number[] {
  const inv = matrixInverse(a);
  return inv.map(row => row.reduce((sum, coeff, j) => sum + coeff * b[j], 0));
}

export function vectorOps(a: [number, number, number], b: [number, number, number]): {
  dot: number;
  cross: [number, number, number];
  magA: number;
  magB: number;
  angleDeg: number | null;
} {
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross: [number, number, number] = [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const magA = Math.hypot(a[0], a[1], a[2]);
  const magB = Math.hypot(b[0], b[1], b[2]);
  const cosT = magA > 0 && magB > 0 ? Math.min(1, Math.max(-1, dot / (magA * magB))) : null;
  return {
    dot,
    cross,
    magA,
    magB,
    angleDeg: cosT !== null ? (Math.acos(cosT) * 180) / Math.PI : null,
  };
}

export function solveOhmsLaw(voltageV?: number, currentA?: number, resistanceOhm?: number): {
  voltageV: number;
  currentA: number;
  resistanceOhm: number;
  powerW: number;
} {
  if (voltageV !== undefined && currentA !== undefined && currentA !== 0) {
    return { voltageV, currentA, resistanceOhm: voltageV / currentA, powerW: voltageV * currentA };
  }
  if (voltageV !== undefined && resistanceOhm !== undefined && resistanceOhm !== 0) {
    const i = voltageV / resistanceOhm;
    return { voltageV, currentA: i, resistanceOhm, powerW: voltageV * i };
  }
  if (currentA !== undefined && resistanceOhm !== undefined) {
    const v = currentA * resistanceOhm;
    return { voltageV: v, currentA, resistanceOhm, powerW: v * currentA };
  }
  throw new Error('Provide any two positive values (V, I, or R)');
}

export function solveRlcResonance(lHenry: number, cFarad: number, rOhm = 0): {
  resonantHz: number;
  omegaRadS: number;
  qFactor: number | null;
} {
  if (lHenry <= 0 || cFarad <= 0) throw new Error('Inductance L and Capacitance C must be > 0');
  const omegaRadS = 1 / Math.sqrt(lHenry * cFarad);
  const resonantHz = omegaRadS / (2 * Math.PI);
  const qFactor = rOhm > 0 ? (1 / rOhm) * Math.sqrt(lHenry / cFarad) : null;
  return { resonantHz, omegaRadS, qFactor };
}

export function solveProjectile(v0: number, angleDeg: number, gravity = 9.80665): {
  rangeM: number;
  maxHeightM: number;
  flightTimeS: number;
} {
  const rad = (angleDeg * Math.PI) / 180;
  const vx = v0 * Math.cos(rad);
  const vy = v0 * Math.sin(rad);
  const flightTimeS = (2 * vy) / gravity;
  const maxHeightM = (vy * vy) / (2 * gravity);
  const rangeM = vx * flightTimeS;
  return { rangeM, maxHeightM, flightTimeS };
}

export type UnitCategory =
  | 'length'
  | 'area'
  | 'volume'
  | 'mass'
  | 'force'
  | 'pressure'
  | 'torque'
  | 'energy'
  | 'power'
  | 'temperature'
  | 'electrical';

export const UNIT_FACTORS: Record<Exclude<UnitCategory, 'temperature'>, Record<string, number>> = {
  length: { m: 1, cm: 0.01, mm: 0.001, km: 1000, in: 0.0254, ft: 0.3048, yd: 0.9144, mi: 1609.344 },
  area: { 'm²': 1, 'cm²': 1e-4, 'km²': 1e6, 'in²': 0.00064516, 'ft²': 0.09290304, acre: 4046.8564224 },
  volume: { L: 1, mL: 0.001, 'm³': 1000, 'cm³': 0.001, gal: 3.785411784, qt: 0.946352946, 'ft³': 28.3168466 },
  mass: { kg: 1, g: 0.001, mg: 1e-6, lb: 0.45359237, oz: 0.028349523125, ton: 907.18474 },
  force: { N: 1, kN: 1000, lbf: 4.448221615, dyn: 1e-5 },
  pressure: { Pa: 1, kPa: 1000, MPa: 1e6, bar: 100000, psi: 6894.75729, atm: 101325 },
  torque: { 'N·m': 1, 'lb·ft': 1.355817948, 'lb·in': 0.112984829 },
  energy: { J: 1, kJ: 1000, cal: 4.184, kcal: 4184, Wh: 3600, kWh: 3600000, BTU: 1055.05585 },
  power: { W: 1, kW: 1000, MW: 1e6, hp: 745.699872 },
  electrical: { A: 1, mA: 0.001, kA: 1000, V: 1, mV: 0.001, kV: 1000 },
};

export function convertUnit(category: UnitCategory, value: number, fromUnit: string, toUnit: string): number {
  if (category === 'temperature') {
    let celsius = value;
    if (fromUnit === '°F') celsius = ((value - 32) * 5) / 9;
    else if (fromUnit === 'K') celsius = value - 273.15;
    if (toUnit === '°C') return celsius;
    if (toUnit === '°F') return (celsius * 9) / 5 + 32;
    return celsius + 273.15;
  }
  const table = UNIT_FACTORS[category];
  const f = table[fromUnit];
  const t = table[toUnit];
  if (!f || !t) throw new Error('Incompatible unit selection');
  return (value * f) / t;
}

// =========================================================================
// 5. Business & Financial Mode (TVM, Compound, Margin vs Markup, Break-Even, ROI)
// =========================================================================

export function solveTvm(params: {
  n: number;
  iyPct: number;
  pv: number;
  pmt: number;
  fv: number;
  solveFor: 'FV' | 'PV' | 'PMT' | 'N' | 'I/Y';
}): number {
  const { n, iyPct, pv, pmt, fv, solveFor } = params;
  const r = iyPct / 100;

  if (solveFor === 'FV') {
    if (Math.abs(r) < 1e-12) return -(pv + pmt * n);
    const factor = Math.pow(1 + r, n);
    return -(pv * factor + pmt * ((factor - 1) / r));
  }
  if (solveFor === 'PV') {
    if (Math.abs(r) < 1e-12) return -(fv + pmt * n);
    const factor = Math.pow(1 + r, n);
    return -(fv / factor + pmt * ((1 - 1 / factor) / r));
  }
  if (solveFor === 'PMT') {
    if (n === 0) throw new Error('N cannot be 0');
    if (Math.abs(r) < 1e-12) return -(pv + fv) / n;
    const factor = Math.pow(1 + r, n);
    return -(pv * factor + fv) / ((factor - 1) / r);
  }
  if (solveFor === 'N') {
    if (Math.abs(r) < 1e-12) {
      if (pmt === 0) throw new Error('Cannot solve N with r=0 and pmt=0');
      return -(pv + fv) / pmt;
    }
    const num = pmt - fv * r;
    const den = pv * r + pmt;
    if (num / den <= 0) throw new Error('No real period count solves these signs');
    return Math.log(num / den) / Math.log(1 + r);
  }
  // Newton-Raphson solve for I/Y (%)
  let guess = 0.05;
  for (let iter = 0; iter < 60; iter++) {
    const f = (rate: number) => {
      if (Math.abs(rate) < 1e-9) return pv + pmt * n + fv;
      const g = Math.pow(1 + rate, n);
      return pv * g + pmt * ((g - 1) / rate) + fv;
    };
    const val = f(guess);
    if (Math.abs(val) < 1e-8) return guess * 100;
    const eps = 1e-6;
    const deriv = (f(guess + eps) - val) / eps;
    if (Math.abs(deriv) < 1e-12) break;
    guess = Math.max(-0.99, guess - val / deriv);
  }
  return guess * 100;
}

export function calcMarginVsMarkup(cost: number, price: number): {
  profit: number;
  marginPct: number;
  markupPct: number;
} {
  const profit = price - cost;
  return {
    profit,
    marginPct: price !== 0 ? (profit / price) * 100 : 0,
    markupPct: cost !== 0 ? (profit / cost) * 100 : 0,
  };
}

export function calcBreakEven(fixedCosts: number, pricePerUnit: number, variableCost: number): {
  units: number;
  revenue: number;
} {
  const contrib = pricePerUnit - variableCost;
  if (contrib <= 0) throw new Error('Unit price must exceed variable cost');
  const units = fixedCosts / contrib;
  return { units, revenue: units * pricePerUnit };
}

export function calcRoi(initialCost: number, finalValue: number): {
  netGain: number;
  roiPct: number;
} {
  if (initialCost === 0) throw new Error('Initial investment cannot be 0');
  const netGain = finalValue - initialCost;
  return { netGain, roiPct: (netGain / initialCost) * 100 };
}

// =========================================================================
// 6. Programmer Mode (HEX / DEC / OCT / BIN & Bitwise Ops)
// =========================================================================

export function formatAllBases(rawInt: number, bits: 8 | 16 | 32 = 32): {
  signedDec: number;
  unsignedDec: number;
  hex: string;
  oct: string;
  bin: string;
} {
  const mask = bits === 8 ? 0xff : bits === 16 ? 0xffff : 0xffffffff;
  const unsignedDec = (Math.trunc(rawInt) & mask) >>> 0;
  const signBit = 1 << (bits - 1);
  const signedDec = (unsignedDec & signBit) !== 0 ? unsignedDec - (bits === 32 ? 0x100000000 : mask + 1) : unsignedDec;
  return {
    signedDec,
    unsignedDec,
    hex: unsignedDec.toString(16).toUpperCase(),
    oct: unsignedDec.toString(8),
    bin: unsignedDec.toString(2).padStart(bits, '0').replace(/(.{4})(?=.)/g, '$1 '),
  };
}

export function bitwiseCalc(
  op: 'AND' | 'OR' | 'XOR' | 'NOT' | 'LSH' | 'RSH',
  a: number,
  b = 0,
  bits: 8 | 16 | 32 = 32
): number {
  const mask = bits === 8 ? 0xff : bits === 16 ? 0xffff : 0xffffffff;
  const ua = Math.trunc(a) & mask;
  const ub = Math.trunc(b) & mask;
  let res = 0;
  if (op === 'AND') res = ua & ub;
  else if (op === 'OR') res = ua | ub;
  else if (op === 'XOR') res = ua ^ ub;
  else if (op === 'NOT') res = ~ua;
  else if (op === 'LSH') res = ua << Math.min(31, Math.max(0, ub));
  else if (op === 'RSH') res = ua >> Math.min(31, Math.max(0, ub));
  return (res & mask) >>> 0;
}
