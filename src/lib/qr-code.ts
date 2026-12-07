// Pure TypeScript ISO/IEC 18004 QR Code Generator (Byte mode, ECC Level L, Versions 1-10)

interface QrVersionSpec {
  version: number;
  size: number;
  ecPerBlock: number;
  groups: Array<[number, number]>;
  align: number[];
  remainder: number;
}

const QR_VERSIONS: QrVersionSpec[] = [
  { version: 1, size: 21, ecPerBlock: 7, groups: [[1, 19]], align: [], remainder: 0 },
  { version: 2, size: 25, ecPerBlock: 10, groups: [[1, 34]], align: [6, 18], remainder: 7 },
  { version: 3, size: 29, ecPerBlock: 15, groups: [[1, 55]], align: [6, 22], remainder: 7 },
  { version: 4, size: 33, ecPerBlock: 20, groups: [[1, 80]], align: [6, 26], remainder: 7 },
  { version: 5, size: 37, ecPerBlock: 26, groups: [[1, 108]], align: [6, 30], remainder: 7 },
  { version: 6, size: 41, ecPerBlock: 18, groups: [[2, 68]], align: [6, 34], remainder: 7 },
  { version: 7, size: 45, ecPerBlock: 20, groups: [[2, 78]], align: [6, 22, 38], remainder: 0 },
  { version: 8, size: 49, ecPerBlock: 24, groups: [[2, 97]], align: [6, 24, 42], remainder: 0 },
  { version: 9, size: 53, ecPerBlock: 30, groups: [[2, 116]], align: [6, 26, 46], remainder: 0 },
  { version: 10, size: 57, ecPerBlock: 18, groups: [[2, 68], [2, 69]], align: [6, 28, 50], remainder: 0 },
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEcc(data: number[], ecLen: number): number[] {
  const gen = rsGeneratorPoly(ecLen);
  const res = new Array<number>(ecLen).fill(0);
  for (const byte of data) {
    const factor = byte ^ res[0];
    res.shift();
    res.push(0);
    for (let j = 0; j < ecLen; j++) {
      res[j] ^= gfMul(gen[j + 1], factor);
    }
  }
  return res;
}

function buildCodewords(bytes: Uint8Array, spec: QrVersionSpec): number[] {
  const totalDataCw = spec.groups.reduce((sum, [cnt, cw]) => sum + cnt * cw, 0);
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };

  // Mode: Byte (0100) + character count (8 bits for V1-V9, 16 bits for V10)
  pushBits(0b0100, 4);
  pushBits(bytes.length, spec.version <= 9 ? 8 : 16);
  for (const b of bytes) pushBits(b, 8);

  const maxBits = totalDataCw * 8;
  const term = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < term; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCw: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0;
    for (let b = 0; b < 8; b++) v = (v << 1) | bits[i + b];
    dataCw.push(v);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (dataCw.length < totalDataCw) {
    dataCw.push(padBytes[padIdx % 2]);
    padIdx++;
  }

  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  let offset = 0;
  for (const [count, cw] of spec.groups) {
    for (let b = 0; b < count; b++) {
      const slice = dataCw.slice(offset, offset + cw);
      offset += cw;
      dataBlocks.push(slice);
      ecBlocks.push(rsComputeEcc(slice, spec.ecPerBlock));
    }
  }

  const interleaved: number[] = [];
  const maxDataLen = Math.max(...dataBlocks.map(b => b.length));
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) if (i < blk.length) interleaved.push(blk[i]);
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (const blk of ecBlocks) interleaved.push(blk[i]);
  }

  const bitStream: number[] = [];
  for (const cw of interleaved) {
    for (let i = 7; i >= 0; i--) bitStream.push((cw >>> i) & 1);
  }
  for (let i = 0; i < spec.remainder; i++) bitStream.push(0);
  return bitStream;
}

function calcFormatBits(mask: number): number {
  const data = (0b01 << 3) | mask; // ECC Level L = 01
  let rem = data << 10;
  const poly = 0b10100110111;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) rem ^= poly << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function calcVersionBits(version: number): number {
  let rem = version << 12;
  const poly = 0x1f25;
  for (let i = 17; i >= 12; i--) {
    if ((rem >>> i) & 1) rem ^= poly << (i - 12);
  }
  return (version << 12) | rem;
}

function makeBaseMatrix(spec: QrVersionSpec): { grid: number[][]; isFn: boolean[][] } {
  const n = spec.size;
  const grid = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const isFn = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));

  const setFn = (r: number, c: number, val: number) => {
    if (r < 0 || c < 0 || r >= n || c >= n) return;
    grid[r][c] = val;
    isFn[r][c] = true;
  };

  const drawFinder = (r0: number, c0: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr;
        const c = c0 + dc;
        if (r < 0 || c < 0 || r >= n || c >= n) continue;
        const outer = dr === -1 || dr === 7 || dc === -1 || dc === 7;
        const border = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const center = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFn(r, c, !outer && (border || center) ? 1 : 0);
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, n - 7);
  drawFinder(n - 7, 0);

  // Alignment patterns
  const pts = spec.align;
  for (const r0 of pts) {
    for (const c0 of pts) {
      if (isFn[r0]?.[c0]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const val = Math.max(Math.abs(dr), Math.abs(dc)) === 2 || (dr === 0 && dc === 0) ? 1 : 0;
          setFn(r0 + dr, c0 + dc, val);
        }
      }
    }
  }

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    if (!isFn[6][i]) setFn(6, i, i % 2 === 0 ? 1 : 0);
    if (!isFn[i][6]) setFn(i, 6, i % 2 === 0 ? 1 : 0);
  }

  // Dark module & reserve format info
  setFn(n - 8, 8, 1);
  for (let i = 0; i < 9; i++) {
    if (i !== 6) {
      if (!isFn[8][i]) setFn(8, i, 0);
      if (!isFn[i][8]) setFn(i, 8, 0);
    }
  }
  for (let i = 0; i < 8; i++) {
    if (!isFn[8][n - 1 - i]) setFn(8, n - 1 - i, 0);
    if (i < 7 && !isFn[n - 1 - i][8]) setFn(n - 1 - i, 8, 0);
  }

  // Version info (V7+)
  if (spec.version >= 7) {
    const vBits = calcVersionBits(spec.version);
    for (let i = 0; i < 18; i++) {
      const bit = (vBits >>> i) & 1;
      const a = Math.floor(i / 3);
      const b = n - 11 + (i % 3);
      setFn(a, b, bit);
      setFn(b, a, bit);
    }
  }

  return { grid, isFn };
}

function applyMaskAndFormat(base: { grid: number[][]; isFn: boolean[][] }, bits: number[], mask: number): number[][] {
  const n = base.grid.length;
  const g = base.grid.map(r => [...r]);

  let bitIdx = 0;
  let up = true;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < n; step++) {
      const r = up ? n - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = right - dx;
        if (base.isFn[r][c]) continue;
        const bit = bitIdx < bits.length ? bits[bitIdx++] : 0;
        const inv =
          mask === 0 ? (r + c) % 2 === 0 :
          mask === 1 ? r % 2 === 0 :
          mask === 2 ? c % 3 === 0 :
          mask === 3 ? (r + c) % 3 === 0 :
          mask === 4 ? (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0 :
          mask === 5 ? ((r * c) % 2 + (r * c) % 3) === 0 :
          mask === 6 ? (((r * c) % 2 + (r * c) % 3) % 2) === 0 :
          (((r + c) % 2 + (r * c) % 3) % 2) === 0;
        g[r][c] = inv ? bit ^ 1 : bit;
      }
    }
    up = !up;
  }

  const fmt = calcFormatBits(mask);
  for (let i = 0; i < 15; i++) {
    const bit = (fmt >>> i) & 1;
    if (i < 6) g[i][8] = bit;
    else if (i < 8) g[i + 1][8] = bit;
    else g[n - 15 + i][8] = bit;

    if (i < 8) g[8][n - 1 - i] = bit;
    else if (i < 9) g[8][15 - i] = bit;
    else g[8][14 - i] = bit;
  }

  return g;
}

function penaltyScore(g: number[][]): number {
  const n = g.length;
  let score = 0;
  for (let r = 0; r < n; r++) {
    let run = 1;
    for (let c = 1; c < n; c++) {
      if (g[r][c] === g[r][c - 1]) run++;
      else {
        if (run >= 5) score += 3 + (run - 5);
        run = 1;
      }
    }
    if (run >= 5) score += 3 + (run - 5);
  }
  for (let c = 0; c < n; c++) {
    let run = 1;
    for (let r = 1; r < n; r++) {
      if (g[r][c] === g[r - 1][c]) run++;
      else {
        if (run >= 5) score += 3 + (run - 5);
        run = 1;
      }
    }
    if (run >= 5) score += 3 + (run - 5);
  }
  return score;
}

export function generateQrMatrix(text: string): boolean[][] {
  const encoded = new TextEncoder().encode(text);
  const clipped = encoded.length > 270 ? encoded.subarray(0, 270) : encoded;

  const spec =
    QR_VERSIONS.find(v => {
      const cap = v.groups.reduce((s, [cnt, cw]) => s + cnt * cw, 0);
      const headerBytes = v.version <= 9 ? 2 : 3;
      return clipped.length + headerBytes <= cap;
    }) ?? QR_VERSIONS[QR_VERSIONS.length - 1];

  const bits = buildCodewords(clipped, spec);
  const base = makeBaseMatrix(spec);

  let bestGrid = applyMaskAndFormat(base, bits, 0);
  let bestScore = penaltyScore(bestGrid);
  for (let m = 1; m < 8; m++) {
    const candidate = applyMaskAndFormat(base, bits, m);
    const sc = penaltyScore(candidate);
    if (sc < bestScore) {
      bestScore = sc;
      bestGrid = candidate;
    }
  }
  return bestGrid.map(row => row.map(v => v === 1));
}

export function generateQrSvg(text: string, sizePx = 200): string {
  const matrix = generateQrMatrix(text);
  const n = matrix.length;
  const quiet = 2;
  const total = n + quiet * 2;
  const paths: string[] = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (matrix[r][c]) {
        paths.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${sizePx}" height="${sizePx}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#ffffff"/><path d="${paths.join('')}" fill="#111111"/></svg>`;
}
