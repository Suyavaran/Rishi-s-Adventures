import { Painter, shade3, flipCanvas, hash2, makeCanvas } from './PixelArt.js';

/**
 * Phase 4 sprites (original pixel art painted in code): the new enemies,
 * traps, boss projectiles, scenery for each world, and per-world colour
 * "skins" for the World 1 enemies. Sprites face LEFT by default.
 */

const OUT = '#1c1236';
const pair = (c) => ({ left: c, right: flipCanvas(c) });
function finish(p, outline = OUT) {
  p.outline(outline);
  return p.toCanvas();
}
const eye = (p, x, y) => {
  p.rect(x, y, 2, 3, '#ffffff');
  p.set(x, y + 1, '#141024');
  p.set(x, y + 2, '#141024');
};

// ---------------------------------------------------------------- enemies

function finfish(f) {
  const p = new Painter(18, 14);
  p.ellipse(8, 7, 6.5, 5, shade3('#ffd27a', '#ff9a3a', '#d0601c'));
  // tail
  const t = f ? 1 : -1;
  for (let y = 0; y < 7; y++) for (let x = 0; x < 3 + Math.abs(3 - y) * 0.4; x++) p.set(14 + x, 4 + y + (y < 3 ? t : 0), y % 2 ? '#ff7a2a' : '#ffb04a');
  // stripes and fin
  for (let y = 3; y < 11; y++) p.set(10, y, '#ffffff');
  p.set(8, 1, '#ff7a2a');
  p.set(9, 1, '#ff7a2a');
  p.set(9, 2, '#ff7a2a');
  eye(p, 4, 5);
  p.set(2, 9, '#a03a14');
  return finish(p);
}

function jellybell(f) {
  const p = new Painter(16, 18);
  p.ellipse(8, 6, 7, 6, shade3('#ffe0ff', '#e08af0', '#a04ab8'), (x, y) => y <= 8);
  for (const x of [2, 5, 8, 11, 13]) {
    for (let y = 9; y < 15 + ((x + f) % 2) * 2; y++) p.set(x + (y % 3 === 0 ? (f ? 1 : -1) : 0), y, y % 2 ? '#e08af0' : '#ffb0ff');
  }
  p.set(5, 5, '#141024');
  p.set(10, 5, '#141024');
  p.set(4, 3, '#ffffff');
  return finish(p);
}

function crystalbat(f) {
  const p = new Painter(20, 14);
  p.ellipse(10, 7, 4, 4, shade3('#c8b0ff', '#8a64e0', '#5a3cb0'));
  const up = f === 0;
  for (let i = 0; i < 7; i++) {
    const wy = up ? 7 - Math.floor(i / 2) - 2 : 7 + Math.floor(i / 3);
    p.set(5 - i * 0.7, wy, '#6a48c8');
    p.set(5 - i * 0.7, wy + 1, '#4a2e90');
    p.set(15 + i * 0.7, wy, '#6a48c8');
    p.set(15 + i * 0.7, wy + 1, '#4a2e90');
  }
  p.set(8, 2, '#ecd8ff');
  p.set(12, 2, '#ecd8ff');
  p.set(8, 6, '#ffe14a');
  p.set(11, 6, '#ffe14a');
  p.set(9, 9, '#ffffff');
  p.set(11, 9, '#ffffff');
  return finish(p);
}

function crystalbatHang() {
  const p = new Painter(14, 14);
  p.rect(6, 0, 2, 2, '#4a2e90');
  p.ellipse(7, 7, 4, 5.5, shade3('#8a64e0', '#6a48c8', '#3a2480'));
  p.set(5, 9, '#ffe14a');
  p.set(8, 9, '#ffe14a');
  return finish(p);
}

function stalactite() {
  const p = new Painter(14, 18);
  for (let y = 0; y < 17; y++) {
    const half = Math.max(0, Math.round(6 * (1 - y / 17)));
    for (let dx = -half; dx <= half; dx++) p.set(7 + dx, y, dx < -1 ? '#c8b8e8' : dx > 1 ? '#5a4c84' : '#8e7cba');
  }
  p.set(6, 3, '#ffffff');
  p.set(6, 4, '#ecd8ff');
  return finish(p);
}

function emberknight(f, bare) {
  const p = new Painter(18, 20);
  // body armour
  p.rect(4, 8, 10, 8, '#6c7080');
  p.rect(5, 9, 8, 6, '#9aa0b0');
  p.rect(5, 11, 8, 1, '#ff6a3a');
  // head / helmet
  if (bare) {
    p.ellipse(9, 5, 4, 4, '#ffb070');
    p.rect(6, 1, 6, 2, '#d04a2a');
    eye(p, 6, 4);
  } else {
    p.rect(4, 0, 10, 8, '#7c8090');
    p.rect(5, 1, 8, 6, '#a8aec0');
    p.rect(5, 4, 6, 2, '#141024');
    p.set(6, 4, '#ff8a3a');
    p.rect(8, 0, 2, 1, '#ff6a3a');
  }
  // shield
  p.rect(1, 8, 4, 8, '#b84a2a');
  p.rect(2, 9, 2, 6, '#ffb84a');
  // legs
  const a = f === 0;
  p.rect(a ? 5 : 6, 16, 3, 3, '#4a4e58');
  p.rect(a ? 11 : 10, 16, 3, 3, '#4a4e58');
  return finish(p);
}

function flamewisp(f) {
  const p = new Painter(16, 18);
  for (let y = 0; y < 16; y++) {
    const half = Math.round(Math.sin((y / 16) * Math.PI) * 6 + (y > 8 ? 1 : 0));
    for (let dx = -half; dx <= half; dx++) {
      const flick = y < 5 && (dx + f + y) % 3 === 0;
      if (flick) continue;
      const d = Math.abs(dx) / (half + 1);
      p.set(8 + dx + (y < 6 ? (f ? 1 : -1) : 0), y + 1, d < 0.4 && y > 6 ? '#fff6c0' : d < 0.7 ? '#ffd84a' : '#ff6a1c');
    }
  }
  p.set(6, 10, '#3a1008');
  p.set(9, 10, '#3a1008');
  return finish(p, '#7a1a08');
}

// ---------------------------------------------------------------- traps

function spikedBall(f) {
  const p = new Painter(14, 14);
  p.ellipse(7, 7, 4.5, 4.5, shade3('#e8e8f0', '#9aa0b0', '#5a5e6c'));
  const pts = f ? [[7, 0], [7, 13], [0, 7], [13, 7]] : [[2, 2], [11, 2], [2, 11], [11, 11]];
  for (const [x, y] of pts) {
    p.set(x, y, '#ffffff');
    p.set(x + Math.sign(7 - x), y + Math.sign(7 - y), '#c8ccd8');
  }
  return finish(p);
}

function crusher(angry) {
  const p = new Painter(32, 32);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      let c = '#8a8296';
      if (x < 2 || y < 2) c = '#b8b0c8';
      else if (x > 29 || y > 29) c = '#4e4858';
      else if ((x + y * 3) % 11 === 0) c = '#78708a';
      p.set(x, y, c);
    }
  }
  for (let x = 2; x < 30; x += 4) p.set(x, 31, '#e8e8f0');
  // face
  p.rect(7, 10, 6, 5, '#ffffff');
  p.rect(19, 10, 6, 5, '#ffffff');
  p.rect(angry ? 9 : 10, 12, 3, 3, '#141024');
  p.rect(angry ? 20 : 20, 12, 3, 3, '#141024');
  if (angry) {
    for (let i = 0; i < 6; i++) {
      p.set(7 + i, 8 + Math.floor(i / 2), '#2a2232');
      p.set(24 - i, 8 + Math.floor(i / 2), '#2a2232');
    }
  }
  p.rect(10, 21, 12, 3, angry ? '#c8283a' : '#2a2232');
  for (let x = 11; x < 22; x += 2) p.set(x, 21, '#ffffff');
  return finish(p);
}

function flame(f) {
  const p = new Painter(16, 16);
  for (let y = 0; y < 16; y++) {
    for (let x = 2; x < 14; x++) {
      const w = Math.sin((y + f * 5) * 0.8 + x) * 1.5;
      const d = Math.abs(x - 8 + w * 0.4);
      if (d > 5.5) continue;
      p.set(x, y, d < 1.8 ? '#fff6c0' : d < 3.6 ? '#ffd84a' : '#ff6a1c');
    }
  }
  return p.toCanvas();
}

function lavaBlob(f) {
  const p = new Painter(14, 16);
  p.ellipse(7, f ? 9 : 7, 5, 5.5, shade3('#fff0a0', '#ffa01c', '#d0381c'));
  p.set(5, f ? 7 : 5, '#3a1008');
  p.set(8, f ? 7 : 5, '#3a1008');
  if (!f) for (let y = 12; y < 16; y++) p.set(7 + (y % 2), y, '#ff6a1c');
  return finish(p, '#6a1408');
}

// ---------------------------------------------------------------- projectiles

function rockShot(f) {
  const p = new Painter(14, 14);
  p.ellipse(7, 7, 5.5, 5, shade3('#b8acd0', '#7a6e98', '#4a4068'));
  p.set(5 + f, 5, '#e0d8f0');
  return finish(p);
}
function bubbleShot(f) {
  const p = new Painter(14, 14);
  p.ellipse(7, 7, 5.5 + f * 0.5, 5.5 - f * 0.5, (nx, ny) => (nx * nx + ny * ny > 0.6 ? '#8ad8ff' : '#d8f4ff'));
  p.set(5, 4, '#ffffff');
  p.set(4, 5, '#ffffff');
  return finish(p, '#2a6aa8');
}
function fireShot(f) {
  const p = new Painter(14, 12);
  p.ellipse(7, 6, 5, 4, (nx) => (Math.abs(nx) < 0.4 ? '#fff6c0' : '#ffa01c'));
  for (let x = f; x < 4; x += 2) p.set(11 + x / 2, 6 + (x % 3) - 1, '#ff6a1c');
  return finish(p, '#8a1a08');
}
function boltShot(f) {
  const p = new Painter(10, 18);
  const xs = f ? [5, 4, 3, 4, 5, 6, 5, 4] : [4, 5, 6, 5, 4, 3, 4, 5];
  xs.forEach((x, i) => {
    p.rect(x, i * 2, 2, 2, '#fff6a0');
    p.set(x - 1, i * 2, '#ffd84a');
  });
  return finish(p, '#6a5aff');
}
function snowShot(f) {
  const p = new Painter(14, 14);
  p.ellipse(7, 7, 5.5, 5.5, shade3('#ffffff', '#e4eefc', '#a8bce0'));
  p.set(5 + f * 3, 6, '#c8d8f0');
  return finish(p, '#4a6a9a');
}
function sandShot(f) {
  const p = new Painter(12, 12);
  p.ellipse(6, 6, 4.5, 4.5, shade3('#fff0b8', '#e6b866', '#a8783e'));
  p.set(4 + f, 4, '#fff8d8');
  return finish(p, '#5a3a14');
}

// ---------------------------------------------------------------- scenery

function crystals() {
  const p = new Painter(30, 26);
  for (const [cx, h, c] of [[8, 18, ['#ecd8ff', '#a07aff', '#5a3cb0']], [16, 25, ['#d8fff4', '#5fe0c8', '#2a8a80']], [23, 14, ['#ecd8ff', '#a07aff', '#5a3cb0']]]) {
    for (let y = 0; y < h; y++) {
      const half = Math.min(3, Math.round(y / 2));
      for (let dx = -half; dx <= half; dx++) p.set(cx + dx, 26 - h + y, dx < 0 ? c[0] : dx === 0 ? c[1] : c[2]);
    }
  }
  return finish(p);
}
function stalagmite() {
  const p = new Painter(16, 22);
  for (let y = 0; y < 22; y++) {
    const half = Math.round((y / 22) * 6);
    for (let dx = -half; dx <= half; dx++) p.set(8 + dx, y, dx < 0 ? '#8a7aaa' : '#5e5080');
  }
  return finish(p);
}
function cactus() {
  const p = new Painter(20, 28);
  const g = (x, y, w, h) => p.rect(x, y, w, h, (xx) => (xx === x ? '#9ad04c' : xx === x + w - 1 ? '#3e7e2a' : '#5aa63a'));
  g(8, 2, 5, 26);
  g(2, 10, 4, 8);
  g(2, 16, 7, 3);
  g(15, 6, 4, 9);
  g(12, 13, 7, 3);
  for (let y = 4; y < 26; y += 4) p.set(10, y, '#e8ffb0');
  return finish(p);
}
function ruin() {
  const p = new Painter(22, 34);
  p.rect(4, 4, 14, 30, (x, y) => ((y + (x > 10 ? 3 : 0)) % 8 === 0 ? '#b08a50' : x < 8 ? '#f0d49a' : '#d8b878'));
  p.rect(1, 0, 20, 4, '#e0c088');
  p.rect(0, 30, 22, 4, '#c8a468');
  for (let y = 6; y < 30; y++) if (hash2(1, y) > 0.8) p.set(14, y, '#8a6a3a');
  return finish(p);
}
function palm() {
  const p = new Painter(36, 44);
  for (let y = 12; y < 44; y++) {
    const x = 18 + Math.round(Math.sin(y * 0.08) * 3);
    p.rect(x - 2, y, 4, 1, y % 4 === 0 ? '#8a5a30' : '#b07a44');
  }
  for (let k = 0; k < 6; k++) {
    const a = -Math.PI + (k / 5) * Math.PI;
    for (let r = 0; r < 15; r++) {
      const x = 19 + Math.cos(a) * r;
      const y = 12 + Math.sin(a) * r * 0.5 + (r * r) / 30;
      p.set(x, y, '#3eaa3c');
      p.set(x, y + 1, '#1f6e2c');
    }
  }
  p.ellipse(18, 14, 2, 2, '#7a4a22');
  return finish(p);
}
function coral() {
  const p = new Painter(24, 24);
  const branch = (x, y, len, a, c) => {
    for (let i = 0; i < len; i++) p.rect(Math.round(x + Math.cos(a) * i), Math.round(y - Math.sin(a) * i), 2, 2, c);
  };
  branch(11, 23, 20, Math.PI / 2, '#ff7a8a');
  branch(11, 16, 10, Math.PI / 4, '#ff9aa8');
  branch(11, 12, 9, (Math.PI * 3) / 4, '#ff9aa8');
  branch(6, 23, 12, Math.PI / 2.3, '#ffb070');
  branch(17, 23, 10, Math.PI / 1.7, '#ffb070');
  return finish(p);
}
function seaweed() {
  const p = new Painter(14, 32);
  for (const [bx, h] of [[4, 30], [9, 22]]) {
    for (let y = 0; y < h; y++) {
      const x = bx + Math.round(Math.sin(y * 0.35) * 2);
      p.rect(x, 32 - y - 1, 2, 1, y % 5 === 0 ? '#5ad08a' : '#2e9a5a');
    }
  }
  return finish(p);
}
function fern() {
  const p = new Painter(28, 18);
  for (let k = 0; k < 5; k++) {
    const a = Math.PI * 0.15 + (k / 4) * Math.PI * 0.7;
    for (let r = 0; r < 12; r++) {
      const x = 14 + Math.cos(a) * r;
      const y = 17 - Math.sin(a) * r + (r * r) / 40;
      p.set(x, y, '#5cb84a');
      if (r % 2) p.set(x + 1, y + 1, '#2e8240');
    }
  }
  return finish(p);
}
function glowshroom() {
  const p = new Painter(22, 24);
  for (const [cx, h, r] of [[7, 16, 6], [16, 10, 4]]) {
    p.rect(cx - 1, 24 - h, 3, h, '#e8dcc0');
    p.ellipse(cx, 24 - h, r, r * 0.6, (nx, ny) => (ny < 0 ? '#9ff7e0' : '#4fd6c0'), (x, y) => y <= 24 - h);
    p.set(cx - 2, 24 - h - 2, '#ffffff');
  }
  return finish(p);
}
function pine() {
  const p = new Painter(28, 44);
  p.rect(12, 34, 4, 10, '#6a4224');
  for (let y = 0; y < 36; y++) {
    const half = Math.round((y % 12) / 12 * 6 + (y / 36) * 8);
    for (let dx = -half; dx <= half; dx++) p.set(14 + dx, y, y % 12 < 3 && Math.abs(dx) >= half - 2 ? '#ffffff' : dx < 0 ? '#2e7a5a' : '#1e5a46');
  }
  return finish(p);
}
function snowbush() {
  const p = new Painter(30, 16);
  p.ellipse(15, 11, 13, 7, shade3('#4a9a7a', '#2e7a5a', '#1e5a46'));
  p.ellipse(15, 7, 11, 4, '#ffffff', (x, y) => y < 9);
  return finish(p);
}
function torch(f) {
  const p = new Painter(10, 22);
  p.rect(4, 10, 3, 12, '#5a3a2a');
  p.rect(2, 9, 7, 2, '#8a8e98');
  for (let y = 0; y < 9; y++) {
    const half = Math.round(Math.sin((y / 9) * Math.PI) * 3);
    for (let dx = -half; dx <= half; dx++) p.set(5 + dx + (y < 4 ? (f ? 1 : -1) : 0), y, Math.abs(dx) < 2 ? '#fff6a0' : '#ff8a1c');
  }
  return finish(p);
}
function banner() {
  const p = new Painter(16, 30);
  p.rect(0, 0, 16, 2, '#8a8e98');
  for (let y = 2; y < 28; y++) for (let x = 2; x < 14; x++) if (y < 24 || Math.abs(x - 7.5) > y - 24) p.set(x, y, x < 4 || x > 11 ? '#7a1a2a' : '#b02a3a');
  p.ellipse(8, 12, 3, 3, '#ffd84a');
  return finish(p);
}
function cloudpuff() {
  const p = new Painter(36, 18);
  for (const [x, y, r] of [[10, 11, 7], [18, 8, 9], [27, 11, 7]]) p.ellipse(x, y, r, r * 0.8, (nx, ny) => (ny > 0.4 ? '#dce8fa' : '#ffffff'));
  return finish(p, '#b8d4f8');
}

// ---------------------------------------------------------------- skins

/** Recolour a sprite: hue-shift its colourful pixels (outlines/greys stay). */
function recolor(canvas, fn) {
  const c = makeCanvas(canvas.width, canvas.height);
  const g = c.getContext('2d');
  g.drawImage(canvas, 0, 0);
  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const [r, gg, b] = fn(d[i], d[i + 1], d[i + 2]);
    d[i] = r;
    d[i + 1] = gg;
    d[i + 2] = b;
  }
  g.putImageData(img, 0, 0);
  return c;
}

function hueShift(deg, satMul = 1, lightAdd = 0) {
  return (r, g, b) => {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;
    const dd = max - min;
    if (dd < 0.12 || l > 0.93) return [r * 255, g * 255, b * 255]; // keep greys, white
    s = l > 0.5 ? dd / (2 - max - min) : dd / (max + min);
    if (max === r) h = (g - b) / dd + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / dd + 2;
    else h = (r - g) / dd + 4;
    h = (h * 60 + deg + 360) % 360;
    s = Math.min(1, s * satMul);
    const L = Math.max(0, Math.min(1, l + lightAdd));
    const q = L < 0.5 ? L * (1 + s) : L + s - L * s;
    const pp = 2 * L - q;
    const t = (x) => {
      x = (x + 1) % 1;
      if (x < 1 / 6) return pp + (q - pp) * 6 * x;
      if (x < 1 / 2) return q;
      if (x < 2 / 3) return pp + (q - pp) * (2 / 3 - x) * 6;
      return pp;
    };
    const hh = h / 360;
    return [t(hh + 1 / 3) * 255, t(hh) * 255, t(hh - 1 / 3) * 255];
  };
}

/** Per-world colour shifts for the enemies. */
export const SKIN_SHIFTS = {
  cave: [150, 0.9, -0.05],
  desert: [-60, 0.9, 0.05],
  ocean: [90, 1, 0],
  forest: [-20, 1.1, -0.06],
  snow: [110, 0.55, 0.12],
  sky: [40, 0.9, 0.08],
  castle: [-110, 1, -0.1],
};

const SKINNABLE = ['grumbug', 'pricklet', 'boingo', 'buzzwing', 'shellback', 'nutling', 'moundmole', 'stalactite', 'crystalbat'];

/** Maps any colour to an ice palette by its lightness (dark ice .. white). */
function icy(r, g, b) {
  const l = (Math.max(r, g, b) + Math.min(r, g, b)) / 510;
  const k = Math.min(1, l * 1.35);
  return [70 + k * 175, 130 + k * 122, 190 + k * 65];
}

/** Recoloured copies of the enemy sprites for a world (null for meadow). */
export function buildSkins(sprites, theme) {
  const sh = SKIN_SHIFTS[theme];
  if (!sh) return null;
  const fn = hueShift(sh[0], sh[1], sh[2]);
  const out = {};
  for (const k of SKINNABLE) {
    const set = sprites[k];
    if (!set) continue;
    if (Array.isArray(set)) out[k] = set.map((fr) => ({ left: recolor(fr.left, fn), right: recolor(fr.right, fn) }));
    else if (set.getContext) out[k] = recolor(set, fn);
  }
  // in the snow, falling rocks are icicles: pale, glassy blue
  if (theme === 'snow' && sprites.stalactite) out.stalactite = recolor(sprites.stalactite, icy);
  return out;
}

export function buildSprites4() {
  return {
    finfish: [pair(finfish(0)), pair(finfish(1))],
    jellybell: [pair(jellybell(0)), pair(jellybell(1))],
    crystalbat: [pair(crystalbat(0)), pair(crystalbat(1))],
    crystalbatHang: crystalbatHang(),
    stalactite: stalactite(),
    emberknight: [pair(emberknight(0, false)), pair(emberknight(1, false))],
    emberknightBare: [pair(emberknight(0, true)), pair(emberknight(1, true))],
    flamewisp: [pair(flamewisp(0)), pair(flamewisp(1))],
    trap: {
      ball: [spikedBall(0), spikedBall(1)],
      crusher: [crusher(false), crusher(true)],
      flame: [flame(0), flame(1)],
      bubble: [lavaBlob(0), lavaBlob(1)],
    },
    projectile4: {
      rock: [rockShot(0), rockShot(1)],
      bubble: [bubbleShot(0), bubbleShot(1)],
      fireball: [fireShot(0), fireShot(1)],
      bolt: [boltShot(0), boltShot(1)],
      snowball: [snowShot(0), snowShot(1)],
      sandball: [sandShot(0), sandShot(1)],
    },
    deco4: {
      crystals: crystals(),
      stalagmite: stalagmite(),
      cactus: cactus(),
      ruin: ruin(),
      palm: palm(),
      coral: coral(),
      seaweed: seaweed(),
      fern: fern(),
      glowshroom: glowshroom(),
      pine: pine(),
      snowbush: snowbush(),
      torch: torch(0),
      banner: banner(),
      cloudpuff: cloudpuff(),
    },
  };
}
