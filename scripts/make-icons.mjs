import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}
function makePng(size) {
  const rowLen = 1 + size * 4;
  const raw = Buffer.alloc(size * rowLen);
  for (let y = 0; y < size; y++) {
    const rowOff = y * rowLen;
    raw[rowOff] = 0;
    const ny = y / size;
    for (let x = 0; x < size; x++) {
      const nx = x / size;
      const dx = Math.abs(nx - 0.5);
      const inBook = dx >= 0.018 && dx <= 0.24 && ny >= 0.30 && ny <= 0.70;
      const isSpine = dx <= 0.024 && ny >= 0.65 && ny <= 0.71;
      const isLine = dx > 0.05 && dx < 0.19 && (Math.abs(ny - 0.41) < 0.013 || Math.abs(ny - 0.50) < 0.013 || Math.abs(ny - 0.59) < 0.013);
      const fg = (inBook || isSpine) && !isLine;
      const p = rowOff + 1 + x * 4;
      raw[p] = fg ? 245 : 69;
      raw[p + 1] = fg ? 243 : 105;
      raw[p + 2] = fg ? 236 : 90;
      raw[p + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}


function makeTvBanner(w = 320, h = 180) {
  const rowLen = 1 + w * 4;
  const raw = Buffer.alloc(h * rowLen);
  for (let y = 0; y < h; y++) {
    const rowOff = y * rowLen;
    raw[rowOff] = 0;
    const ny = y / h;
    for (let x = 0; x < w; x++) {
      const nx = x / w;
      const border = nx < 0.02 || nx > 0.98 || ny < 0.035 || ny > 0.965;
      const innerBorder = !border && ((nx >= 0.03 && nx <= 0.036) || (nx >= 0.964 && nx <= 0.97) || (ny >= 0.055 && ny <= 0.068) || (ny >= 0.932 && ny <= 0.945));
      const dx = Math.abs(nx - 0.5);
      const inBook = dx >= 0.012 && dx <= 0.145 && ny >= 0.25 && ny <= 0.75;
      const isSpine = dx <= 0.015 && ny >= 0.69 && ny <= 0.76;
      const isLine = dx > 0.032 && dx < 0.115 && (Math.abs(ny - 0.39) < 0.016 || Math.abs(ny - 0.50) < 0.016 || Math.abs(ny - 0.61) < 0.016);
      const fg = (inBook || isSpine) && !isLine;
      const p = rowOff + 1 + x * 4;
      if (fg) {
        raw[p] = 245; raw[p + 1] = 243; raw[p + 2] = 236;
      } else if (innerBorder) {
        raw[p] = 212; raw[p + 1] = 175; raw[p + 2] = 104;
      } else if (border) {
        raw[p] = 52; raw[p + 1] = 82; raw[p + 2] = 70;
      } else {
        raw[p] = 69; raw[p + 1] = 105; raw[p + 2] = 90;
      }
      raw[p + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('public', { recursive: true });
mkdirSync('android/app/src/main/res/drawable', { recursive: true });
writeFileSync('public/icon-192.png', makePng(192));
writeFileSync('public/icon-512.png', makePng(512));
writeFileSync('android/app/src/main/res/drawable/tv_banner.png', makeTvBanner(320, 180));
