import { makeCanvas } from './PixelArt.js';

// Original 5x7 bitmap font. Each glyph is 7 rows of 5 bits.
const G = {
  A: '01110 10001 10001 11111 10001 10001 10001',
  B: '11110 10001 10001 11110 10001 10001 11110',
  C: '01110 10001 10000 10000 10000 10001 01110',
  D: '11110 10001 10001 10001 10001 10001 11110',
  E: '11111 10000 10000 11110 10000 10000 11111',
  F: '11111 10000 10000 11110 10000 10000 10000',
  G: '01110 10001 10000 10111 10001 10001 01111',
  H: '10001 10001 10001 11111 10001 10001 10001',
  I: '01110 00100 00100 00100 00100 00100 01110',
  J: '00111 00010 00010 00010 00010 10010 01100',
  K: '10001 10010 10100 11000 10100 10010 10001',
  L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001',
  N: '10001 10001 11001 10101 10011 10001 10001',
  O: '01110 10001 10001 10001 10001 10001 01110',
  P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101',
  R: '11110 10001 10001 11110 10100 10010 10001',
  S: '01111 10000 10000 01110 00001 00001 11110',
  T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110',
  V: '10001 10001 10001 10001 10001 01010 00100',
  W: '10001 10001 10001 10101 10101 10101 01010',
  X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100',
  Z: '11111 00001 00010 00100 01000 10000 11111',
  0: '01110 10001 10011 10101 11001 10001 01110',
  1: '00100 01100 00100 00100 00100 00100 01110',
  2: '01110 10001 00001 00010 00100 01000 11111',
  3: '11111 00010 00100 00010 00001 10001 01110',
  4: '00010 00110 01010 10010 11111 00010 00010',
  5: '11111 10000 11110 00001 00001 10001 01110',
  6: '00110 01000 10000 11110 10001 10001 01110',
  7: '11111 00001 00010 00100 01000 01000 01000',
  8: '01110 10001 10001 01110 10001 10001 01110',
  9: '01110 10001 10001 01111 00001 00010 01100',
  ' ': '00000 00000 00000 00000 00000 00000 00000',
  '.': '00000 00000 00000 00000 00000 01100 01100',
  ',': '00000 00000 00000 00000 01100 00100 01000',
  '!': '00100 00100 00100 00100 00100 00000 00100',
  '?': '01110 10001 00001 00010 00100 00000 00100',
  ':': '00000 01100 01100 00000 01100 01100 00000',
  '-': '00000 00000 00000 11111 00000 00000 00000',
  '+': '00000 00100 00100 11111 00100 00100 00000',
  '/': '00001 00010 00010 00100 01000 01000 10000',
  "'": '00100 00100 01000 00000 00000 00000 00000',
  '"': '01010 01010 00000 00000 00000 00000 00000',
  '(': '00010 00100 01000 01000 01000 00100 00010',
  ')': '01000 00100 00010 00010 00010 00100 01000',
  '%': '11001 11010 00010 00100 01000 01011 10011',
  '*': '00000 10101 01110 11111 01110 10101 00000',
  x: '00000 00000 10001 01010 00100 01010 10001',
  '<': '00010 00110 01110 11110 01110 00110 00010',
  '>': '01000 01100 01110 01111 01110 01100 01000',
  '^': '00100 01110 11111 00000 00000 00000 00000',
  v: '00000 00000 00000 00000 11111 01110 00100',
  '=': '00000 00000 11111 00000 11111 00000 00000',
  _: '00000 00000 00000 00000 00000 00000 11111',
  '@': '01010 11111 11111 11111 01110 00100 00000', // heart
  '#': '01010 11111 01010 01010 11111 01010 00000',
  $: '01110 11111 11011 11011 11011 11111 01110', // coin
};

export const GLYPH_W = 5;
export const GLYPH_H = 7;
export const ADVANCE = 6;
const CHARS = Object.keys(G);
const INDEX = Object.fromEntries(CHARS.map((c, i) => [c, i]));

const atlasCache = new Map();

function atlas(color) {
  let a = atlasCache.get(color);
  if (a) return a;
  a = makeCanvas(CHARS.length * GLYPH_W, GLYPH_H);
  const g = a.getContext('2d');
  g.fillStyle = color;
  CHARS.forEach((ch, i) => {
    G[ch].split(' ').forEach((row, y) => {
      for (let x = 0; x < 5; x++) if (row[x] === '1') g.fillRect(i * GLYPH_W + x, y, 1, 1);
    });
  });
  atlasCache.set(color, a);
  return a;
}

function glyphIndex(ch) {
  if (ch in INDEX) return INDEX[ch];
  const up = ch.toUpperCase();
  if (up in INDEX) return INDEX[up];
  return INDEX['?'];
}

export function textWidth(text, scale = 1) {
  return text.length ? (text.length * ADVANCE - 1) * scale : 0;
}

/**
 * Draw pixel text. opts: { color, scale, align: left|center|right,
 * shadow: color | null, outline: color | null }
 */
export function drawText(ctx, text, x, y, opts = {}) {
  const scale = opts.scale || 1;
  const color = opts.color || '#ffffff';
  const w = textWidth(text, scale);
  if (opts.align === 'center') x -= Math.floor(w / 2);
  else if (opts.align === 'right') x -= w;
  x = Math.round(x);
  y = Math.round(y);
  if ((opts.outline || opts.shadow) && text.length && typeof document !== 'undefined') {
    // outlined / shadowed text takes up to 10 passes per letter: draw it
    // once into a small canvas and reuse that while the text is unchanged
    const key = `${text}|${color}|${opts.outline || ''}|${opts.shadow || ''}|${scale}`;
    let c = TEXT_CACHE.get(key);
    if (!c) {
      if (TEXT_CACHE.size >= TEXT_CACHE_MAX) TEXT_CACHE.clear();
      c = makeCanvas(w + 2 + scale, GLYPH_H * scale + 2 + scale);
      const g = c.getContext('2d');
      passes(g, text, 1, 1, color, opts.outline, opts.shadow, scale);
      TEXT_CACHE.set(key, c);
    }
    ctx.drawImage(c, x - 1, y - 1);
    return w;
  }
  passes(ctx, text, x, y, color, opts.outline, opts.shadow, scale);
  return w;
}

const TEXT_CACHE = new Map();
const TEXT_CACHE_MAX = 400;
const OUTLINE = [-1, 0, 1, 0, 0, -1, 0, 1, -1, -1, 1, -1, -1, 1, 1, 1];

function passes(ctx, text, x, y, color, outline, shadow, scale) {
  if (outline) for (let i = 0; i < OUTLINE.length; i += 2) blit(ctx, text, x + OUTLINE[i], y + OUTLINE[i + 1], outline, scale);
  if (shadow) blit(ctx, text, x + scale, y + scale, shadow, scale);
  blit(ctx, text, x, y, color, scale);
}

/** Number of cached text images (for tests). */
export function textCacheSize() {
  return TEXT_CACHE.size;
}

function blit(ctx, text, x, y, color, scale) {
  const a = atlas(color);
  for (let i = 0; i < text.length; i++) {
    const gi = glyphIndex(text[i]);
    ctx.drawImage(a, gi * GLYPH_W, 0, GLYPH_W, GLYPH_H, x + i * ADVANCE * scale, y, GLYPH_W * scale, GLYPH_H * scale);
  }
}

/** Word-wrap text to a maximum width in pixels (scale 1). */
export function wrapText(text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (textWidth(t) > maxW && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * The big, colourful title logo, rendered once to a canvas:
 * chunky 3x letters, per-letter colours with top highlight + bottom shade,
 * thick navy outline and a drop shadow.
 */
export function renderLogo(text, scale, colors) {
  const pad = 4;
  const w = textWidth(text, scale) + pad * 2;
  const h = GLYPH_H * scale + pad * 2;
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  const body = makeCanvas(w, h);
  const bg = body.getContext('2d');
  let ci = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === ' ') continue;
    const [top, mid, bot] = colors[ci++ % colors.length];
    const rows = (G[ch] || G[ch.toUpperCase()] || G['?']).split(' ');
    rows.forEach((row, y) => {
      for (let x = 0; x < 5; x++) {
        if (row[x] !== '1') continue;
        for (let sy = 0; sy < scale; sy++) {
          const py = y * scale + sy;
          const t = py / (GLYPH_H * scale);
          bg.fillStyle = t < 0.3 ? top : t < 0.72 ? mid : bot;
          bg.fillRect(pad + i * ADVANCE * scale + x * scale, pad + py, scale, 1);
        }
      }
    });
  }
  // shadow + outline by stamping the silhouette
  const sil = makeCanvas(w, h);
  const sg = sil.getContext('2d');
  sg.drawImage(body, 0, 0);
  sg.globalCompositeOperation = 'source-in';
  sg.fillStyle = '#1b1540';
  sg.fillRect(0, 0, w, h);
  g.globalAlpha = 0.5;
  g.drawImage(sil, 3, 3);
  g.globalAlpha = 1;
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, -1], [-1, 1], [1, 1], [-2, -1], [2, 1], [-1, 2], [1, -2], [2, -1], [-2, 1], [1, 2], [-1, -2]]) {
    g.drawImage(sil, dx, dy);
  }
  g.drawImage(body, 0, 0);
  return c;
}
