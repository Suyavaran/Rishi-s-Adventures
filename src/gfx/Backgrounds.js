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
    sun: { color: '#fff6c0', core: '#ffe680' },
    ground: '#2c8c44',
    skyBands: ['#5aa8ff', '#66b2ff', '#74bcff', '#84c6ff', '#94d0ff', '#a6dbff', '#b8e4ff', '#cdeeff'],
    layers: [
      { canvas: mountains(), parallax: 0.12, yParallax: 0.05, offsetFromHorizon: -96, drift: 0 },
      { canvas: clouds(), parallax: 0.2, yParallax: 0.08, offsetFromHorizon: -190, drift: 4 },
      { canvas: hills(), parallax: 0.35, yParallax: 0.12, offsetFromHorizon: -70, drift: 0 },
      { canvas: treeLine(), parallax: 0.55, yParallax: 0.2, offsetFromHorizon: -38, drift: 0 },
    ],
  };
}

// ------------------------------------------------------------------ Phase 4
// One background per world theme, built from a few parameterised layers.

/** A ridge silhouette: fill below a periodic height line. */
function silhouette(H, base, terms, fill, edge, opts = {}) {
  const p = new Painter(LAYER_W, H);
  for (let x = 0; x < LAYER_W; x++) {
    const top = Math.round(base - ridge(x, terms));
    for (let y = Math.max(0, top); y < H; y++) {
      let c = fill;
      if (y - top < (opts.cap || 0)) c = opts.capColor;
      if (y === top) c = edge;
      if (opts.shade && (x + y * 2) % opts.shade === 0) c = opts.shadeColor;
      p.set(x, y, c);
    }
  }
  return p.toCanvas();
}

/** A row of shapes (trees, crystals, towers...) painted by `draw(p, cx, i)`. */
function row(H, n, draw, outline) {
  const p = new Painter(LAYER_W, H);
  for (let i = 0; i < n; i++) {
    const cx = (i * LAYER_W) / n + hash2(i, 3) * (LAYER_W / n) * 0.5;
    for (const wrap of [-LAYER_W, 0, LAYER_W]) draw(p, cx + wrap, i);
  }
  if (outline) p.outline(outline);
  return p.toCanvas();
}

function cloudBank(H, list, light, shadow, edge) {
  const p = new Painter(LAYER_W, H);
  for (const [cx, cy, s] of list) {
    for (const [dx, dy, r] of [[-14, 4, 9], [-4, -2, 12], [9, 0, 11], [19, 5, 8], [0, 6, 10]]) {
      for (const wrap of [-LAYER_W, 0, LAYER_W]) p.ellipse(cx + dx * s + wrap, cy + dy * s, r * s * 1.2, r * s * 0.8, (nx, ny) => (ny > 0.45 ? shadow : light));
    }
  }
  if (edge) p.outline(edge);
  return p.toCanvas();
}

const L = (canvas, parallax, offsetFromHorizon, yParallax = parallax * 0.35, drift = 0) => ({ canvas, parallax, yParallax, offsetFromHorizon, drift });

const BUILDERS = {
  cave() {
    const rocks = silhouette(120, 60, [[16, 3, 0.2], [10, 7, 1.1], [5, 15, 2.4]], '#241a44', '#3a2c66');
    const crystals = row(
      70,
      14,
      (p, cx, i) => {
        const h = 18 + hash2(i, 4) * 26;
        const cols = i % 3 === 0 ? ['#d8fff4', '#5fe0c8', '#2a8a80'] : ['#ecd8ff', '#a07aff', '#5a3cb0'];
        for (let k = -1; k <= 1; k++) {
          const hh = h * (k === 0 ? 1 : 0.6);
          for (let y = 0; y < hh; y++) {
            const half = Math.max(1, Math.round((y / hh) * 4));
            for (let dx = -half; dx <= half; dx++) p.set(cx + k * 7 + dx, 70 - hh + y, dx < 0 ? cols[0] : dx === 0 ? cols[1] : cols[2]);
          }
        }
      },
      '#1a1236',
    );
    const pillars = silhouette(140, 90, [[30, 4, 0.7], [12, 9, 2]], '#16102e', '#2a1f52');
    return {
      skyBands: ['#0c0820', '#100a2a', '#140d34', '#18103c', '#1c1344', '#20164c', '#241a54', '#281e5c'],
      sun: null,
      twinkle: true,
      ground: '#16102e',
      layers: [L(rocks, 0.1, -110), L(crystals, 0.3, -66), L(pillars, 0.5, -40)],
    };
  },
  /** Deep water: blue depths, shafts of light, kelp and coral silhouettes. */
  underwater() {
    const rays = (() => {
      const p = new Painter(LAYER_W, 120);
      for (let k = 0; k < 5; k++) {
        const x0 = 20 + k * 90;
        for (let y = 0; y < 120; y++) {
          const w = 6 + y * 0.12;
          for (let dx = 0; dx < w; dx++) if ((dx + y) % 3 !== 0) p.set(Math.round(x0 + y * 0.35 + dx), y, '#4a9ae0');
        }
      }
      return p.toCanvas();
    })();
    const reef = silhouette(110, 60, [[14, 3, 0.4], [8, 6, 1.7]], '#123a78', '#1c4c90');
    const kelp = row(
      90,
      9,
      (p, cx, i) => {
        const h = 40 + hash2(i, 7) * 40;
        for (let y = 0; y < h; y++) {
          const x = Math.round(cx + Math.sin(y * 0.18 + i) * 3);
          p.set(x, 90 - y, '#1f6a5a');
          p.set(x + 1, 90 - y, '#2a8a6a');
          if (y % 9 === 4) p.ellipse(x + 3, 90 - y, 3, 1, '#2a8a6a');
        }
      },
      '#0e2e60',
    );
    return {
      skyBands: ['#2a78c8', '#246cbc', '#1f60ae', '#1a55a0', '#164a92', '#124084', '#0f3676', '#0c2c68'],
      sun: null,
      twinkle: false,
      bubbles: true,
      ground: '#0c2c68',
      layers: [L(rays, 0.05, -150, 0.02), L(reef, 0.15, -70), L(kelp, 0.35, -40)],
    };
  },
  desert() {
    const far = silhouette(90, 50, [[10, 2, 0.3], [6, 5, 1.4]], '#f0c27a', '#ffe0a0', { cap: 3, capColor: '#ffe9b8' });
    const pyramids = row(
      90,
      3,
      (p, cx, i) => {
        const h = 46 + i * 10;
        for (let y = 0; y < h; y++) for (let dx = -y; dx <= y; dx++) p.set(cx + dx, 90 - h + y, dx < 0 ? '#e0a860' : '#c08040');
        for (let y = 8; y < h; y += 7) for (let dx = -y; dx <= y; dx++) if (dx % 2 === 0) p.set(cx + dx, 90 - h + y, '#a86e34');
      },
      '#7a4a1e',
    );
    const near = silhouette(80, 40, [[12, 3, 1.0], [5, 7, 0.2]], '#e8b060', '#fff0c0', { cap: 2, capColor: '#ffe0a0', shade: 13, shadeColor: '#d49a50' });
    return {
      skyBands: ['#ffb46a', '#ffbe72', '#ffc87c', '#ffd286', '#ffdc92', '#ffe49e', '#ffecac', '#fff2bc'],
      sun: { color: '#fffbe0', core: '#fff2a0', big: true },
      ground: '#e8b060',
      layers: [L(far, 0.12, -80), L(pyramids, 0.22, -84), L(near, 0.45, -40)],
    };
  },
  ocean() {
    const clouds = cloudBank(72, [[60, 24, 1], [210, 36, 0.9], [380, 20, 1.1]], '#ffffff', '#dceeff', '#a8d0f0');
    const sea = (() => {
      const p = new Painter(LAYER_W, 80);
      for (let y = 0; y < 80; y++) {
        for (let x = 0; x < LAYER_W; x++) {
          let c = y < 30 ? '#3a9ae0' : y < 55 ? '#2e86d0' : '#2474bc';
          if ((x * 7 + y * 13) % 53 === 0 && y % 4 === 0) c = '#bfe8ff';
          if (y === 0) c = '#8ad0ff';
          p.set(x, y, c);
        }
      }
      return p.toCanvas();
    })();
    const isles = row(
      60,
      3,
      (p, cx, i) => {
        p.ellipse(cx, 60, 30 + i * 6, 14, '#3e9e6a');
        p.rect(Math.round(cx) + 4, 22, 2, 26, '#7a5a30');
        for (let k = 0; k < 5; k++) p.ellipse(cx + 5 + Math.cos(k * 1.3) * 7, 22 + Math.sin(k * 1.3) * 3, 6, 2, '#2e8a50');
      },
      '#1e5a3a',
    );
    return {
      skyBands: ['#62b8ff', '#6ec0ff', '#7ac8ff', '#88d0ff', '#96d8ff', '#a6e0ff', '#b6e8ff', '#c8f0ff'],
      sun: { color: '#fff6c0', core: '#ffe680' },
      ground: '#2474bc',
      layers: [L(clouds, 0.15, -180, 0.06, 3), L(sea, 0.05, -44, 0.1), L(isles, 0.2, -98, 0.1)],
    };
  },
  forest() {
    const trunks = row(
      160,
      7,
      (p, cx, i) => {
        const w = 14 + hash2(i, 9) * 10;
        p.rect(Math.round(cx - w / 2), 0, Math.round(w), 160, '#2a3a3a');
        p.rect(Math.round(cx - w / 2) + 2, 0, 2, 160, '#3a4e4a');
      },
      null,
    );
    const canopy = silhouette(70, 30, [[10, 5, 0.4], [6, 13, 1.7]], '#1e4a3a', '#2e6a4a');
    const bushes = row(
      60,
      18,
      (p, cx, i) => {
        p.ellipse(cx, 50, 16 + hash2(i, 2) * 8, 18, shade3('#4aa060', '#2e8048', '#1e5a36'));
        if (i % 4 === 0) {
          p.rect(Math.round(cx) - 1, 30, 2, 8, '#e8dcc0');
          p.ellipse(cx, 30, 6, 3, '#c84aa0');
        }
      },
      '#123a24',
    );
    return {
      skyBands: ['#1e3a4a', '#244452', '#2a4e5a', '#325a62', '#3a666a', '#447272', '#4e7e78', '#5a8a7e'],
      sun: null,
      fireflies: true,
      ground: '#123a24',
      layers: [L(trunks, 0.15, -160), L(canopy, 0.1, -200, 0.05), L(bushes, 0.45, -42)],
    };
  },
  snow() {
    const peaks = silhouette(120, 52, [[26, 2, 0.4], [14, 5, 1.3], [6, 11, 2.2]], '#8ea6d8', '#5d6fc0', { cap: 10, capColor: '#f4f8ff' });
    const clouds = cloudBank(60, [[80, 20, 0.9], [300, 30, 1]], '#ffffff', '#e4ecf8', '#c0d0ea');
    const pines = row(
      70,
      22,
      (p, cx, i) => {
        const h = 34 + hash2(i, 5) * 22;
        for (let y = 0; y < h; y++) {
          const half = Math.round((y / h) * 9 + (y % 6 === 0 ? 1 : 0));
          for (let dx = -half; dx <= half; dx++) p.set(cx + dx, 70 - h + y, y % 6 < 2 && Math.abs(dx) > half - 2 ? '#f4f8ff' : dx < 0 ? '#2e6a5a' : '#24584a');
        }
      },
      '#163a34',
    );
    return {
      skyBands: ['#9ab8e8', '#a4c0ec', '#aec8f0', '#b8d0f2', '#c2d8f4', '#ccdff6', '#d6e6f8', '#e0eefa'],
      sun: { color: '#ffffff', core: '#f4f8ff' },
      snowfall: true,
      ground: '#dfe8f8',
      layers: [L(peaks, 0.12, -100), L(clouds, 0.2, -190, 0.08, 6), L(pines, 0.45, -50)],
    };
  },
  sky() {
    const high = cloudBank(80, [[40, 30, 1.3], [200, 40, 1.1], [330, 26, 1.4], [460, 44, 1.0]], '#ffffff', '#e6f0ff', '#b8d4f8');
    const isles = row(
      70,
      4,
      (p, cx, i) => {
        const r = 22 + i * 5;
        p.ellipse(cx, 30, r, 8, '#86d06a');
        for (let y = 30; y < 60; y++) {
          const half = Math.round(r * (1 - (y - 30) / 32));
          for (let dx = -half; dx <= half; dx++) p.set(cx + dx, y, (dx + y) % 7 === 0 ? '#9a7aa0' : '#b494b8');
        }
      },
      '#6a5480',
    );
    const low = cloudBank(70, [[100, 40, 1.6], [280, 46, 1.8], [450, 38, 1.5]], '#ffffff', '#dce8fa', null);
    return {
      skyBands: ['#3a8cff', '#4a98ff', '#5aa4ff', '#6ab0ff', '#7cbcff', '#8ec8ff', '#a2d4ff', '#b6e0ff'],
      sun: { color: '#fff6c0', core: '#ffe680' },
      ground: '#ffffff',
      layers: [L(high, 0.08, -200, 0.04, 2), L(isles, 0.18, -130, 0.08), L(low, 0.35, -40, 0.15, 5)],
    };
  },
  castle() {
    const volcano = silhouette(130, 70, [[40, 1, 1.6], [8, 6, 0.5]], '#3a1a22', '#ff6a3a', { cap: 2, capColor: '#c83a2a' });
    const towers = row(
      110,
      5,
      (p, cx, i) => {
        const h = 60 + hash2(i, 7) * 40;
        const w = 18;
        p.rect(Math.round(cx - w / 2), 110 - h, w, h, '#1e1420');
        for (let k = 0; k < 4; k++) p.rect(Math.round(cx - w / 2) + k * 5, 110 - h - 4, 3, 4, '#1e1420');
        p.rect(Math.round(cx) - 1, 110 - h + 12, 3, 5, '#ffb84a');
        p.rect(Math.round(cx) - 1, 110 - h + 30, 3, 5, i % 2 ? '#ffb84a' : '#5a3a2a');
      },
      null,
    );
    const wall = silhouette(60, 34, [[2, 8, 0]], '#2a1c28', '#4a3040', { shade: 9, shadeColor: '#1e141c' });
    return {
      skyBands: ['#1a0a14', '#240c16', '#300e18', '#3e121a', '#4e161a', '#62201c', '#782c1e', '#8e3a20'],
      sun: null,
      embers: true,
      ground: '#1e141c',
      layers: [L(volcano, 0.08, -120), L(towers, 0.25, -110), L(wall, 0.45, -40)],
    };
  },
};

const bgCache = new Map();

/** Background for a world theme ('meadow' is the original World 1 one). */
export function buildThemeBackground(theme) {
  if (!BUILDERS[theme]) return buildMeadowBackground();
  if (!bgCache.has(theme)) bgCache.set(theme, BUILDERS[theme]());
  return bgCache.get(theme);
}
