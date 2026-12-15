import { Painter, shade3, hash2 } from './PixelArt.js';

/**
 * Parallax background layers (original procedural pixel art).
 * Each layer is a horizontally tileable canvas of width LAYER_W.
 */
export const LAYER_W = 512;

const TAU = Math.PI * 2;

/** Periodic height function: seamless over LAYER_W. */
function ridge(x, terms) {
  let h = 0;
  for (const [amp, freq, phase] of terms) h += amp * Math.sin((x / LAYER_W) * TAU * freq + phase);
  return h;
}

function mountains() {
  const H = 110;
  const p = new Painter(LAYER_W, H);
  const terms = [
    [22, 2, 0.4],
    [14, 5, 1.3],
    [6, 11, 2.2],
  ];
  for (let x = 0; x < LAYER_W; x++) {
    const top = Math.round(48 - ridge(x, terms));
    const slope = ridge(x + 1, terms) - ridge(x - 1, terms);
    for (let y = Math.max(0, top); y < H; y++) {
      let c = slope < 0 ? '#7f95dd' : '#93a9ec';
      if (y < 40 && y - top < 6 + hash2(x, 1) * 3) c = slope < 0 ? '#dfe8ff' : '#f4f8ff';
      if (y === top) c = '#5d6fc0';
      if (y > 85) c = '#8aa2e4';
      p.set(x, y, c);
    }
  }
  return p.toCanvas();
}

function clouds() {
  const H = 72;
  const p = new Painter(LAYER_W, H);
  const list = [
    [40, 20, 1.0],
    [150, 44, 0.8],
    [250, 14, 1.2],
    [360, 38, 0.9],
    [450, 22, 1.0],
  ];
  for (const [cx, cy, s] of list) {
    const blobs = [
      [-14, 4, 9],
      [-4, -2, 12],
      [9, 0, 11],
      [19, 5, 8],
      [0, 6, 10],
    ];
    for (const [dx, dy, r] of blobs) {
      for (const wrap of [-LAYER_W, 0, LAYER_W]) {
        p.ellipse(cx + dx * s + wrap, cy + dy * s, r * s * 1.2, r * s * 0.8, (nx, ny) => (ny > 0.45 ? '#d6e6ff' : '#ffffff'));
      }
    }
  }
  p.outline('#a8c4f0');
  return p.toCanvas();
}

function hills() {
  const H = 100;
  const p = new Painter(LAYER_W, H);
  const centers = [
    [60, 46, 58],
    [190, 30, 70],
    [320, 50, 54],
    [430, 36, 64],
  ];
  for (const [cx, top, r] of centers) {
    for (const wrap of [-LAYER_W, 0, LAYER_W]) {
      p.ellipse(cx + wrap, top + r, r, r, shade3('#8fe48a', '#5cc66a', '#3e9e56'), (x, y) => y < H);
    }
  }
  // stripes of darker grass for depth
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < LAYER_W; x++) {
      if (p.opaque(x, y) && (x + y * 3) % 29 === 0) p.set(x, y, '#46ae5c');
    }
  }
  p.outline('#2e7a46');
  return p.toCanvas();
}

function treeLine() {
  const H = 64;
  const p = new Painter(LAYER_W, H);
  const sh = shade3('#5ccf62', '#34a04c', '#237a3c');
  for (let i = 0; i < 26; i++) {
    const cx = (i * LAYER_W) / 26 + hash2(i, 3) * 10;
    const r = 10 + hash2(i, 5) * 9;
    const cy = 30 + hash2(i, 7) * 10;
    for (const wrap of [-LAYER_W, 0, LAYER_W]) {
      p.rect(Math.round(cx + wrap) - 1, Math.round(cy), 3, H - Math.round(cy), '#5a3a1e');
      p.ellipse(cx + wrap, cy, r * 0.8, r, sh);
    }
  }
  p.rect(0, 50, LAYER_W, 14, '#2c8c44');
  p.outline('#1a5a2c');
  return p.toCanvas();
}

export function buildMeadowBackground() {
  return {
    skyBands: ['#5aa8ff', '#66b2ff', '#74bcff', '#84c6ff', '#94d0ff', '#a6dbff', '#b8e4ff', '#cdeeff'],
    layers: [
      { canvas: mountains(), parallax: 0.12, yParallax: 0.05, offsetFromHorizon: -96, drift: 0 },
      { canvas: clouds(), parallax: 0.2, yParallax: 0.08, offsetFromHorizon: -190, drift: 4 },
      { canvas: hills(), parallax: 0.35, yParallax: 0.12, offsetFromHorizon: -70, drift: 0 },
      { canvas: treeLine(), parallax: 0.55, yParallax: 0.2, offsetFromHorizon: -38, drift: 0 },
    ],
  };
}
