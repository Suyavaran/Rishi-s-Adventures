import { Painter, shade3, flipCanvas, hash2 } from './PixelArt.js';
import { buildSprites4 } from './Sprites4.js';
import { buildBossSprites } from './BossArt.js';

/**
 * Original pixel-art sprites for enemies, items and scenery, painted in code.
 * Every sprite faces LEFT by default; `flip` versions are generated.
 */

const OUT = '#1c1236';

function finish(p, outline = OUT) {
  p.outline(outline);
  return p.toCanvas();
}

// --------------------------------------------------------------- enemies

function grumbug(frame) {
  const p = new Painter(18, 16);
  // shell dome
  p.ellipse(9.5, 9, 7.5, 6.5, shade3('#9ef07a', '#44b84c', '#2a7a36'), (x, y) => y <= 11);
  // shell seam + spots
  for (let y = 4; y <= 11; y++) p.set(10, y, '#2a7a36');
  for (const [x, y] of [[7, 5], [13, 6], [8, 9], [12, 9]]) p.set(x, y, '#c8ff9a');
  // belly band
  p.rect(3, 11, 13, 2, '#f6cf52');
  p.rect(3, 12, 13, 1, '#d29a2a');
  // face
  p.ellipse(4, 8.5, 2.6, 3.2, '#ffffff');
  p.set(3, 8, '#141024');
  p.set(3, 9, '#141024');
  p.set(4, 8, '#141024');
  p.set(4, 7, '#ffffff');
  // feet
  const a = frame === 0;
  p.rect(a ? 4 : 5, 13, 2, 2, '#e0782c');
  p.rect(a ? 9 : 8, 13, 2, 2, '#e0782c');
  p.rect(a ? 13 : 14, 13, 2, 2, '#e0782c');
  return finish(p);
}

function grumbugSquashed() {
  const p = new Painter(18, 16);
  p.ellipse(9, 12.5, 8, 2.8, shade3('#9ef07a', '#44b84c', '#2a7a36'));
  p.rect(2, 14, 14, 1, '#f6cf52');
  p.set(4, 12, '#141024');
  p.set(6, 12, '#141024');
  return finish(p);
}

function pricklet(frame) {
  const p = new Painter(18, 16);
  // spikes
  const spikes = [[5, 4], [8, 2], [11, 2], [14, 4], [16, 7]];
  for (const [sx, sy] of spikes) {
    for (let i = 0; i < 4; i++) {
      p.set(sx, sy + i, i === 0 ? '#ffffff' : '#c8b6ff');
      if (i > 1) p.set(sx - 1, sy + i, '#9a7ee8');
      if (i > 1) p.set(sx + 1, sy + i, '#7a5cd0');
    }
  }
  // body
  p.ellipse(10, 10.5, 7, 4.8, shade3('#b49cff', '#7d5ae0', '#523aa8'));
  // face/snout
  p.ellipse(3.5, 11.5, 2.8, 2.2, '#ffcf9e');
  p.set(1, 11, '#2a1630');
  p.set(5, 9, '#141024');
  p.set(5, 10, '#141024');
  // feet
  const a = frame === 0;
  p.rect(a ? 5 : 6, 14, 2, 1, '#3a2470');
  p.rect(a ? 12 : 11, 14, 2, 1, '#3a2470');
  return finish(p);
}

function boingo(frame) {
  const p = new Painter(18, 18);
  const jump = frame === 1;
  const cy = jump ? 9 : 11;
  const ry = jump ? 6 : 5;
  // eye bumps
  p.ellipse(5, cy - ry + 1, 2.8, 2.8, '#ff9ccf');
  p.ellipse(12, cy - ry + 1, 2.8, 2.8, '#ff9ccf');
  // body
  p.ellipse(8.5, cy, 7.5, ry, shade3('#ffc4e2', '#ff7ab8', '#d2468e'));
  // eyes
  p.ellipse(5, cy - ry + 1, 1.8, 1.8, '#ffffff');
  p.ellipse(12, cy - ry + 1, 1.8, 1.8, '#ffffff');
  p.set(4, cy - ry + 1, '#141024');
  p.set(11, cy - ry + 1, '#141024');
  // mouth
  for (let x = 4; x <= 9; x++) p.set(x, cy + 1, '#7a1848');
  p.set(4, cy, '#7a1848');
  // belly
  p.ellipse(8.5, cy + 2.5, 4, 1.8, '#ffe0f0');
  // feet
  if (jump) {
    p.rect(2, cy + ry, 2, 3, '#d2468e');
    p.rect(13, cy + ry, 2, 3, '#d2468e');
  } else {
    p.rect(1, cy + ry - 1, 4, 2, '#d2468e');
    p.rect(12, cy + ry - 1, 4, 2, '#d2468e');
  }
  return finish(p);
}

function buzzwing(frame) {
  const p = new Painter(18, 16);
  // wings
  const up = frame === 0;
  p.ellipse(9, up ? 3.5 : 5.5, 3.2, up ? 3.2 : 2.2, '#e8f6ff');
  p.ellipse(13, up ? 4 : 6, 2.6, up ? 2.8 : 2, '#cfeaff');
  // body
  p.ellipse(9.5, 10, 6.5, 4.5, (nx) => {
    const band = Math.floor((nx + 1) * 3.2) % 2 === 0;
    return band ? '#ffcc33' : '#6b3a12';
  });
  p.ellipse(9.5, 10, 6.5, 4.5, (nx, ny) => (nx * 0.5 + ny > 0.55 ? '#00000033' : null));
  // head
  p.ellipse(3.5, 9.5, 3, 3, shade3('#ffe680', '#ffcc33', '#d99a12'));
  p.set(2, 9, '#141024');
  p.set(2, 8, '#ffffff');
  // stinger
  p.set(16, 11, '#3a2008');
  p.set(17, 11, '#3a2008');
  return finish(p);
}

// ----------------------------------------------------------------- items

function heart() {
  const p = new Painter(12, 11);
  p.map(
    [
      '.##...##....',
      '#ww#.#oo#...',
      '#wooooooo#..',
      '#oooooooo#..',
      '#ooooooood#.',
      '.#oooooodd#.',
      '..#oooodd#..',
      '...#oodd#...',
      '....#dd#....',
      '.....##.....',
    ].map((r) => r.slice(0, 11)),
    { '#': '#4a0a1a', o: '#ff4a6a', w: '#ffd0da', d: '#c81e44' },
    0,
    0,
  );
  return p.toCanvas();
}

function lifeBadge() {
  const p = new Painter(16, 16);
  p.ellipse(8, 8, 7, 7, '#5a3a00');
  p.ellipse(8, 8, 6, 6, shade3('#fff4a8', '#f8c838', '#d08e12'));
  // "1+" mark in navy (Rishi's colours)
  for (let y = 5; y <= 10; y++) p.set(6, y, '#1e2a6e');
  p.set(5, 6, '#1e2a6e');
  for (let i = 9; i <= 11; i++) p.set(i, 7, '#1e2a6e');
  for (let i = 6; i <= 8; i++) p.set(10, i, '#1e2a6e');
  return p.toCanvas();
}

// -------------------------------------------------------------- scenery

function bush(w, h, seed) {
  const p = new Painter(w, h);
  const blobs = Math.max(2, Math.round(w / 11));
  const sh = shade3('#8ee86a', '#48b848', '#2a8a3a');
  for (let i = 0; i < blobs; i++) {
    const cx = 7 + (i * (w - 14)) / Math.max(1, blobs - 1);
    // middle blobs are taller: a rounded, hill-like silhouette
    const mid = 1 - Math.abs(i / Math.max(1, blobs - 1) - 0.5) * 1.2;
    const r = h * (0.36 + mid * 0.22 + hash2(i, seed) * 0.06);
    p.ellipse(cx, h - r, r * 1.05, r, sh, (x, y) => y < h);
  }
  p.rect(1, h - 2, w - 2, 2, '#2a8a3a');
  for (let i = 0; i < w / 4; i++) {
    const x = Math.floor(hash2(i, seed, 3) * (w - 4)) + 2;
    const y = Math.floor(hash2(i, seed, 5) * (h - 6)) + 3;
    if (p.opaque(x, y)) p.set(x, y, '#c4ff9a');
  }
  return finish(p, '#174a24');
}

function flowers() {
  const p = new Painter(18, 10);
  const cols = ['#ff5a7a', '#ffe14a', '#ffffff', '#ff9c3f', '#c07aff'];
  for (let i = 0; i < 5; i++) {
    const x = 1 + i * 4 - (i % 2);
    const top = 2 + (i % 2) * 2;
    for (let y = top + 1; y < 10; y++) p.set(x, y, '#2e8a3a');
    const c = cols[i];
    p.set(x - 1, top, c);
    p.set(x + 1, top, c);
    p.set(x, top - 1, c);
    p.set(x, top + 1, c);
    p.set(x, top, '#ffe14a');
    p.set(x + 1, top + 4, '#48b848');
  }
  return p.toCanvas();
}

function tulips() {
  const p = new Painter(18, 14);
  const cols = ['#ff4a6a', '#ffcf3a', '#ff7ab8'];
  for (let i = 0; i < 3; i++) {
    const x = 3 + i * 6;
    for (let y = 6; y < 14; y++) p.set(x, y, '#2e8a3a');
    p.set(x - 1, 10, '#48b848');
    p.set(x + 1, 11, '#48b848');
    const c = cols[i];
    p.rect(x - 2, 2, 5, 4, c);
    p.set(x - 1, 1, c);
    p.set(x + 1, 1, c);
    p.set(x, 2, '#ffffff');
  }
  return finish(p, '#3a1a2a');
}

function fence() {
  const p = new Painter(48, 16);
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 12;
    p.rect(x, 2, 4, 14, '#f0c890');
    p.rect(x + 3, 3, 1, 13, '#b8844c');
    p.set(x + 1, 1, '#f0c890');
    p.set(x + 2, 1, '#f0c890');
  }
  p.rect(0, 5, 48, 3, '#e0b070');
  p.rect(0, 11, 48, 3, '#e0b070');
  p.rect(0, 7, 48, 1, '#b8844c');
  p.rect(0, 13, 48, 1, '#b8844c');
  return finish(p, '#5a3416');
}

function tree() {
  const p = new Painter(44, 66);
  // trunk
  p.rect(18, 34, 8, 32, (x) => (x < 20 ? '#a8703c' : x > 23 ? '#5e3a1a' : '#86542a'));
  p.rect(16, 62, 12, 4, '#5e3a1a');
  // canopy: stacked shaded blobs
  const sh = shade3('#a6f27e', '#4cc04c', '#2a8a3a');
  p.ellipse(22, 22, 17, 14, sh);
  p.ellipse(12, 30, 10, 8, sh);
  p.ellipse(32, 30, 10, 8, sh);
  p.ellipse(22, 12, 11, 9, sh);
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(hash2(i, 4) * 36) + 4;
    const y = Math.floor(hash2(i, 8) * 30) + 4;
    if (p.opaque(x, y)) p.set(x, y, hash2(i, 2) > 0.5 ? '#c8ff9a' : '#2a8a3a');
  }
  // a few red fruits
  for (const [x, y] of [[14, 24], [28, 18], [24, 32]]) {
    p.set(x, y, '#ff4a4a');
    p.set(x + 1, y, '#ff4a4a');
    p.set(x, y + 1, '#c81e2e');
  }
  return finish(p, '#174a24');
}

function rock() {
  const p = new Painter(22, 13);
  p.ellipse(11, 9, 10, 7, shade3('#e2e6ee', '#a3abbd', '#6c7489'), (x, y) => y < 13);
  p.set(7, 5, '#ffffff');
  p.set(14, 8, '#6c7489');
  return finish(p, '#2c3040');
}

function mushrooms() {
  const p = new Painter(18, 13);
  for (const [cx, base, r] of [[5, 13, 4], [13, 13, 3]]) {
    p.rect(cx - 1, base - r - 2, 3, r + 2, '#fff0d8');
    p.ellipse(cx, base - r - 2, r + 1, r * 0.8, (nx, ny) => (ny < -0.2 && Math.abs(nx) < 0.3 ? '#ffffff' : '#ff5a3a'));
  }
  return finish(p, '#4a1a10');
}

// ---------------------------------------------------- checkpoint / goal

function checkpointSprite(active, frame) {
  const p = new Painter(24, 48);
  // pole
  p.rect(3, 4, 2, 44, (x) => (x === 3 ? '#e8e8f0' : '#9aa0b4'));
  p.ellipse(4, 3, 2.5, 2.5, active ? '#ffd23f' : '#c0c6d8');
  p.rect(1, 45, 6, 3, '#6c7489');
  // pennant (yellow & navy stripes = Rishi's polo when active)
  const wave = frame % 2;
  for (let y = 0; y < 12; y++) {
    const len = Math.round(16 - Math.abs(y - 6) * 2.2);
    for (let x = 0; x < len; x++) {
      const yy = 6 + y + (active ? Math.round(Math.sin((x + wave * 3) / 3) * 1) : Math.floor(x / 5));
      const stripe = Math.floor(y / 2) % 2 === 0;
      const c = active ? (stripe ? '#ffcf2e' : '#1e2a6e') : stripe ? '#b8bfd4' : '#8a92a8';
      p.set(5 + x, yy, c);
    }
  }
  return finish(p, '#1c1236');
}

function goalGate(frame) {
  const w = 48;
  const h = 112;
  const p = new Painter(w, h);
  const postX = [6, 36];
  for (const px of postX) {
    for (let y = 20; y < h; y++) {
      const stripe = Math.floor(y / 4) % 2 === 0;
      for (let x = 0; x < 6; x++) {
        let c = stripe ? '#ffcf2e' : '#1e2a6e';
        if (x === 0) c = stripe ? '#fff0a0' : '#3a4aa0';
        if (x === 5) c = stripe ? '#c89412' : '#121a4a';
        p.set(px + x, y, c);
      }
    }
    p.ellipse(px + 3, 19, 4, 4, shade3('#fff4a8', '#f8c838', '#d08e12'));
  }
  // banner between posts
  for (let x = 12; x < 36; x++) {
    const sag = Math.round(Math.sin(((x - 12) / 24) * Math.PI) * 4);
    const cols = ['#ff4a6a', '#ff9c3f', '#ffe14a', '#6cd24c', '#4aa8ff', '#a07aff'];
    for (let i = 0; i < 6; i++) p.set(x, 22 + sag + i, cols[i]);
  }
  // big star on top
  const cx = 24;
  const cy = 9;
  const s = frame % 2 === 0 ? 1 : 0;
  const star = [
    '....#....',
    '...#y#...',
    '...#y#...',
    '####yy###',
    '#yyyywyy#',
    '.#yyyyy#.',
    '..#yyy#..',
    '.#yy#yy#.',
    '#y#...#y#',
  ];
  p.map(star, { '#': '#6b4300', y: s ? '#fff07a' : '#ffd23f', w: '#ffffff' }, cx - 4, cy - 4 - s);
  return p.toCanvas();
}

function signSprite() {
  const p = new Painter(18, 20);
  p.rect(8, 10, 2, 10, '#7a4a22');
  p.rect(1, 1, 16, 11, (x, y) => (y === 1 ? '#ffd08a' : y === 11 ? '#9a5a2a' : '#e8a35a'));
  for (let x = 3; x < 15; x += 3) p.set(x, 6, '#9a5a2a');
  // "!" mark
  p.rect(8, 3, 2, 5, '#1e2a6e');
  p.rect(8, 9, 2, 1, '#1e2a6e');
  return finish(p, '#3a1f10');
}


// ------------------------------------------------------ Phase 2: enemies

function shellback(frame) {
  // armadillo-beetle: banded steel-blue armour, tan face and feet
  const p = new Painter(18, 16);
  p.ellipse(10, 9, 7.5, 6.5, (nx, ny) => {
    const band = Math.floor((nx + 1) * 3.5) % 2 === 0;
    const d = nx * 0.6 + ny * 0.8;
    if (d < -0.45) return '#d8ecff';
    if (d > 0.5) return band ? '#3a5a9a' : '#2e4a82';
    return band ? '#6c9ce0' : '#5582c8';
  }, (x, y) => y <= 12);
  for (const x of [8, 11, 14]) for (let y = 4; y <= 11; y++) if (p.opaque(x, y)) p.set(x, y, '#2a3e72');
  // face
  p.ellipse(4, 10, 3, 2.8, shade3('#ffe2b0', '#e8b878', '#b8844c'));
  p.set(3, 9, '#141024');
  p.set(2, 10, '#5a2a12');
  // feet
  const a = frame === 0;
  p.rect(a ? 4 : 5, 13, 2, 2, '#b8844c');
  p.rect(a ? 9 : 8, 13, 2, 2, '#b8844c');
  p.rect(a ? 13 : 14, 13, 2, 2, '#b8844c');
  return finish(p);
}

function shellbackShell(frame) {
  // curled ball; `frame` rotates the band pattern for the rolling animation
  const p = new Painter(16, 16);
  p.ellipse(8, 9, 6.5, 6, (nx, ny) => {
    const a = Math.atan2(ny, nx) + frame * (Math.PI / 4);
    const band = Math.floor(((a + Math.PI * 4) / (Math.PI / 3))) % 2 === 0;
    const d = nx * 0.6 + ny * 0.8;
    if (d < -0.5) return '#d8ecff';
    if (d > 0.55) return '#2e4a82';
    return band ? '#6c9ce0' : '#4f78bc';
  });
  p.set(8, 9, '#ffe2b0');
  return finish(p);
}

function nutling(frame) {
  // a little acorn sprite: cap, round face, stubby arms
  const p = new Painter(18, 18);
  const windup = frame === 1;
  // body
  p.ellipse(9, 11, 6.5, 6, shade3('#f0b46a', '#d08840', '#9a5a26'));
  // cap
  p.ellipse(9, 6, 7.5, 4, (nx, ny) => ((Math.floor((nx + 1) * 4) + Math.floor((ny + 1) * 2)) % 2 ? '#7a4a1e' : '#5e3614'), (x, y) => y <= 7);
  p.rect(8, 1, 2, 2, '#5e3614');
  // face
  p.set(6, 10, '#141024');
  p.set(10, 10, '#141024');
  p.set(6, 9, '#ffffff');
  p.set(7, 13, '#7a2a10');
  p.set(8, 13, '#7a2a10');
  // arm (raised when about to throw)
  if (windup) {
    p.rect(13, 4, 2, 5, '#9a5a26');
    p.ellipse(14, 3, 2, 2, '#c07a3a');
  } else {
    p.rect(14, 11, 2, 2, '#9a5a26');
  }
  p.rect(2, 11, 2, 2, '#9a5a26');
  // feet
  p.rect(5, 16, 3, 1, '#5e3614');
  p.rect(10, 16, 3, 1, '#5e3614');
  return finish(p);
}

function moundmole(frame) {
  const p = new Painter(18, 16);
  // round mole: velvety brown, pink nose, big digging claws
  p.ellipse(9.5, 9, 7, 6, shade3('#a88468', '#7a5a44', '#523a2a'));
  p.ellipse(3, 9.5, 2.3, 2, '#ff9cb0');
  p.set(2, 9, '#d2466e');
  p.set(5, 7, '#141024');
  p.set(5, 6, '#ffffff');
  // whiskers
  p.set(1, 11, '#3a2a20');
  p.set(2, 12, '#3a2a20');
  // claws
  const a = frame === 0;
  p.rect(a ? 3 : 4, 13, 3, 2, '#f0d8c0');
  p.rect(a ? 11 : 10, 13, 3, 2, '#f0d8c0');
  return finish(p);
}

function mound(frame) {
  const p = new Painter(20, 8);
  const shake = frame === 1 ? 1 : 0;
  p.ellipse(10 + shake, 8, 8, 5, shade3('#e0a066', '#c47c40', '#9a5a2a'), (x, y) => y < 8);
  for (const [x, y] of [[6, 5], [11, 4], [14, 6]]) p.set(x + shake, y, '#6a3818');
  return finish(p, '#3a1f10');
}

// --------------------------------------------------- Phase 2: power items

function sprout() {
  // Growth Sprout: two big leaves and a golden bud
  const p = new Painter(16, 16);
  p.rect(7, 7, 2, 8, '#2e8a3a');
  p.ellipse(4, 8, 4, 2.6, shade3('#b4f07a', '#6cd24c', '#2a8a3a'));
  p.ellipse(12, 6, 4, 2.6, shade3('#b4f07a', '#6cd24c', '#2a8a3a'));
  p.ellipse(8, 4, 2.6, 3, shade3('#fff4a8', '#ffd23f', '#d08e12'));
  p.set(7, 3, '#ffffff');
  p.rect(5, 14, 6, 2, '#9a5a2a');
  return finish(p);
}

function sparkFlower(frame) {
  // Spark Flower: five petals around a star-shaped centre
  const p = new Painter(16, 17);
  p.rect(7, 9, 2, 7, '#2e8a3a');
  p.ellipse(4.5, 13, 3, 1.6, '#48b848');
  p.ellipse(11.5, 12, 3, 1.6, '#48b848');
  const petal = frame === 0 ? ['#ff9c3f', '#ff5a3a'] : ['#ffb85a', '#ff7a3a'];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    p.ellipse(8 + Math.cos(a) * 4, 6 + Math.sin(a) * 4, 2.6, 2.6, (nx, ny) => (nx + ny < 0 ? petal[0] : petal[1]));
  }
  p.ellipse(8, 6, 2.6, 2.6, '#fff07a');
  p.set(8, 6, '#ffffff');
  return finish(p);
}

function goldenLeaf() {
  // Golden Leaf (cape power-up): matches the golden cape in Rishi's sheet
  const p = new Painter(16, 14);
  p.ellipse(8, 7, 7, 4.6, (nx, ny) => {
    const d = nx * 0.5 + ny * 0.8;
    return d < -0.4 ? '#fff0a0' : d > 0.45 ? '#e8961a' : '#ffc42e';
  });
  for (let x = 2; x <= 13; x++) p.set(x, 7 + (x > 8 ? (x - 8) >> 2 : 0), '#b86a10');
  for (const [x, y] of [[5, 5], [8, 4], [10, 9], [6, 9]]) p.set(x, y, '#d0841a');
  p.set(1, 8, '#b86a10');
  p.set(0, 9, '#b86a10');
  return finish(p, '#6b3a00');
}

function shineStar(frame) {
  const p = new Painter(16, 16);
  const col = frame === 0 ? '#ffe14a' : '#fff6a0';
  p.map(
    [
      '.......#........',
      '......#y#.......',
      '......#y#.......',
      '.....#yyy#......',
      '######yyy######.',
      '#yyyyyywyyyyyy#.',
      '.#yyyyyyyyyyy#..',
      '..#yyyyyyyyy#...',
      '...#yyyyyyy#....',
      '...#yyy#yyy#....',
      '..#yyy#.#yyy#...',
      '..#yy#...#yy#...',
      '.#y#.......#y#..',
      '.##.........##..',
    ],
    { '#': '#8a5a00', y: col, w: '#ffffff' },
    0,
    1,
  );
  p.set(6, 7, '#1e2a6e');
  p.set(9, 7, '#1e2a6e');
  return p.toCanvas();
}

function zoomShoes() {
  // a light sneaker (like Rishi's) with a little wing
  const p = new Painter(16, 14);
  p.ellipse(4, 5, 4, 3, '#ffffff', (x, y) => y < 7);
  p.ellipse(3, 4, 2.6, 2, '#d8ecff');
  p.rect(5, 6, 9, 4, '#f4f4f8');
  p.rect(6, 4, 4, 3, '#f4f4f8');
  p.rect(6, 6, 6, 1, '#1e2a6e');
  p.rect(4, 10, 11, 2, '#ffcf2e');
  p.rect(4, 12, 11, 1, '#c89412');
  for (const x of [7, 9]) p.set(x, 5, '#1e2a6e');
  return finish(p);
}

// --------------------------------------------------- Phase 2: projectiles

function sparkShot(frame) {
  const p = new Painter(10, 10);
  const big = frame % 2 === 0;
  const c = frame < 2 ? '#fff07a' : '#ffb85a';
  p.rect(4, 1, 2, 8, c);
  p.rect(1, 4, 8, 2, c);
  if (big) {
    p.set(2, 2, c);
    p.set(7, 2, c);
    p.set(2, 7, c);
    p.set(7, 7, c);
  }
  p.rect(4, 4, 2, 2, '#ffffff');
  return finish(p, '#b84a10');
}

function acorn(frame) {
  const p = new Painter(9, 10);
  p.ellipse(4.5, 6, 3.5, 3.5, shade3('#f0b46a', '#d08840', '#9a5a26'));
  p.ellipse(4.5, 3, 4, 2, '#5e3614', (x, y) => y <= 3);
  p.set(frame ? 5 : 4, 0, '#5e3614');
  return finish(p);
}

// --------------------------------------------- Phase 2: platforms & gadgets

function liftPiece(kind, part) {
  // 16x8 piece of a floating platform: part = 'l' | 'm' | 'r'
  const p = new Painter(16, 8);
  const wood = kind === 'fall' ? ['#ffb0a0', '#e06a5a', '#a83a3a'] : ['#ffe0a0', '#e8a35a', '#a8642a'];
  for (let x = 0; x < 16; x++) {
    p.set(x, 0, '#3a1f10');
    p.set(x, 1, wood[0]);
    p.set(x, 2, wood[1]);
    p.set(x, 3, x % 8 === 4 ? wood[2] : wood[1]);
    p.set(x, 4, wood[1]);
    p.set(x, 5, wood[2]);
    p.set(x, 6, '#3a1f10');
  }
  if (kind === 'fall') {
    for (const [x, y] of [[3, 2], [4, 3], [11, 4], [12, 3]]) p.set(x, y, '#5a1a1a');
  } else {
    p.set(3, 3, '#ffd23f');
    p.set(12, 3, '#ffd23f');
  }
  if (part === 'l') for (let y = 0; y < 7; y++) p.set(0, y, '#3a1f10');
  if (part === 'r') for (let y = 0; y < 7; y++) p.set(15, y, '#3a1f10');
  return p.toCanvas();
}

function springSprite(squashed) {
  const p = new Painter(16, 16);
  const top = squashed ? 9 : 4;
  // coil
  for (let y = top + 3; y < 14; y++) {
    const on = (y - top) % 3 !== 0;
    if (on) p.rect(4, y, 8, 1, (x) => (x < 6 ? '#e8e8f0' : x > 9 ? '#6c7489' : '#a3abbd'));
  }
  // pad
  p.rect(1, top, 14, 3, (x, y) => (y === top ? '#ff9cb0' : '#e8466e'));
  // base
  p.rect(2, 14, 12, 2, '#6c7489');
  return finish(p);
}

function portalSprite(frame) {
  // Star Gate: an arch of swirling light (the game's take on warp pipes)
  const w = 24;
  const h = 38;
  const p = new Painter(w, h);
  // stone arch
  p.ellipse(12, 12, 11, 11, shade3('#dfe4ee', '#a3abbd', '#6c7489'), (x, y) => y < 14);
  p.rect(1, 12, 4, 26, (x) => (x === 1 ? '#dfe4ee' : x === 4 ? '#6c7489' : '#a3abbd'));
  p.rect(19, 12, 4, 26, (x) => (x === 19 ? '#dfe4ee' : x === 22 ? '#6c7489' : '#a3abbd'));
  // swirling inside
  const cols = ['#7a5cff', '#4aa8ff', '#a07aff', '#c8b6ff'];
  for (let y = 5; y < 38; y++) {
    for (let x = 5; x < 19; x++) {
      const dx = x - 12;
      const dy = y - 13;
      if (y < 13 && dx * dx + dy * dy > 49) continue;
      const a = Math.atan2(dy, dx) + Math.sqrt(dx * dx + dy * dy) * 0.35 + frame * (Math.PI / 3);
      p.set(x, y, cols[Math.floor(((a % (Math.PI * 2)) + Math.PI * 2) / (Math.PI / 2)) % 4]);
    }
  }
  // keystone star
  p.rect(11, 0, 2, 2, '#ffe14a');
  return finish(p);
}

function capeSprite(frame) {
  // golden cape drawn behind Rishi's shoulders; faces RIGHT (Rishi's default)
  // frame 0 = hanging, 1/2 = flowing behind him
  const p = new Painter(16, 18);
  const pal = (nx, ny) => (nx < -0.4 ? '#fff0a0' : nx > 0.5 ? '#e8961a' : '#ffc42e');
  if (frame === 0) {
    p.rect(8, 0, 5, 3, '#ffc42e');
    p.ellipse(9, 9, 4, 8.5, pal, (x, y) => y >= 1);
    for (let y = 4; y < 16; y += 4) p.set(9, y, '#d0841a');
  } else {
    const lift = frame === 1 ? 0 : 2;
    p.rect(11, 0, 4, 3, '#ffc42e');
    p.ellipse(7, 6 + lift, 7.5, 4.5 + (frame === 1 ? 0 : 1), pal);
    for (let x = 2; x < 12; x += 3) p.set(x, 6 + lift, '#d0841a');
  }
  return finish(p, '#6b3a00');
}

// -------------------------------------------------------------- particles

function sparkle() {
  const p = new Painter(7, 7);
  p.map(['...w...', '...y...', '.......', 'wy.w.yw', '.......', '...y...', '...w...'], { w: '#ffffff', y: '#ffe14a' });
  return p.toCanvas();
}

function poof() {
  const p = new Painter(16, 16);
  p.ellipse(8, 8, 7, 7, (nx, ny) => (nx * nx + ny * ny > 0.55 ? '#ffffff' : null));
  p.ellipse(8, 8, 3, 3, '#ffffff');
  return p.toCanvas();
}

// ------------------------------------------------------ Phase 3: World 1 boss

/**
 * THORNHORN: a big plum-shelled rhino beetle with a crown of brambles and a
 * curved horn. Faces LEFT. 54 x 42, feet on the bottom row.
 * pose: walk0 walk1 windup charge0 charge1 stun crouch leap hurt
 */
function thornhorn(pose) {
  const p = new Painter(54, 42);
  const crouch = pose === 'crouch' ? 4 : 0;
  const headDown = pose === 'windup' || pose === 'charge0' || pose === 'charge1' ? 4 : 0;
  const by = 22 + crouch;
  // legs (behind the body)
  const leg = (x, y, len, col) => p.rect(x, y, 3, len, col);
  const legY = by + 9;
  const stance = {
    walk0: [0, 2, 0],
    walk1: [2, 0, 2],
    charge0: [-2, 3, -2],
    charge1: [3, -2, 3],
    leap: [0, 0, 0],
  }[pose] || [0, 0, 0];
  const legLen = pose === 'leap' ? 12 : pose === 'crouch' ? 4 : 9;
  [[18, stance[0]], [30, stance[1]], [42, stance[2]]].forEach(([x, dx]) => {
    leg(x + dx, legY, legLen, '#3a1a3a');
    p.rect(x + dx - 1, legY + legLen - 1, 5, 2, '#24102a');
  });
  // shell
  p.ellipse(33, by, 19, 14, (nx, ny) => {
    const d = nx * 0.55 + ny * 0.85;
    if (d < -0.55) return '#f0a6d8';
    if (d < -0.15) return '#c0509a';
    if (d > 0.55) return '#5a1a4a';
    return '#8e2e72';
  }, (x, y) => y <= by + 10);
  // shell seam and spots
  for (let y = by - 13; y <= by + 9; y++) if (p.opaque(34, y)) p.set(34, y, '#4a123c');
  for (const [x, y] of [[27, by - 6], [41, by - 4], [29, by + 3], [44, by + 4]]) {
    p.set(x, y, '#ffd0ec');
    p.set(x + 1, y, '#e88ac8');
  }
  // belly rim
  for (let x = 16; x <= 50; x++) if (p.opaque(x, by + 10)) p.set(x, by + 10, '#3a1030');
  // bramble crown along the top of the shell
  for (let x = 20; x <= 46; x++) {
    const top = by - Math.round(Math.sqrt(Math.max(0, 1 - ((x - 33) / 19) ** 2)) * 14);
    p.set(x, top - 1, (x % 3 === 0) ? '#2e6330' : '#3e8a3a');
    p.set(x, top - 2, (x % 4 === 1) ? '#4aa84a' : null);
    if (x % 5 === 0) {
      p.set(x, top - 3, '#f4e6d0');
      p.set(x, top - 4, '#ffffff');
    }
    if (x % 9 === 4) {
      p.set(x, top - 3, '#ff6a9a');
      p.set(x + 1, top - 3, '#ff9ac0');
    }
  }
  // head
  const hy = by + 2 + headDown;
  p.ellipse(13, hy, 9, 7.5, shade3('#9a5a9a', '#6a2a6a', '#3e123e'));
  // horn: curves up and forward
  const hornTip = headDown ? [1, hy - 4] : [3, hy - 14];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const x = Math.round(12 + (hornTip[0] - 12) * t);
    const y = Math.round(hy - 4 + (hornTip[1] - (hy - 4)) * t - Math.sin(t * Math.PI) * 2);
    const r = Math.max(0, Math.round(2.5 * (1 - t)));
    for (let dx = -r; dx <= r; dx++) p.set(x + dx, y, dx < 0 ? '#fff4dc' : '#e8d0a8');
    p.set(x, y + 1, '#b89a70');
  }
  // eye
  const ex = 9;
  const ey = hy - 1;
  if (pose === 'stun') {
    p.set(ex - 1, ey - 1, '#ffffff');
    p.set(ex + 1, ey + 1, '#ffffff');
    p.set(ex + 1, ey - 1, '#ffffff');
    p.set(ex - 1, ey + 1, '#ffffff');
    p.set(ex, ey, '#ffffff');
  } else if (pose === 'hurt') {
    p.rect(ex - 2, ey, 4, 1, '#ffffff');
    p.rect(6, hy + 3, 4, 2, '#2a0a1a');
  } else {
    p.rect(ex - 2, ey - 1, 4, 3, '#ffe14a');
    p.rect(ex - 1, ey, 2, 2, '#1a0a10');
    // angry brow
    p.set(ex - 3, ey - 3, '#24102a');
    p.set(ex - 2, ey - 2, '#24102a');
    p.set(ex - 1, ey - 2, '#24102a');
    p.set(ex, ey - 2, '#24102a');
    p.set(ex + 1, ey - 1, '#24102a');
  }
  // nostril steam while winding up
  if (pose === 'windup') {
    p.set(2, hy + 3, '#ffffff');
    p.set(1, hy + 2, '#e0e0ff');
    p.set(0, hy + 4, '#ffffff');
  }
  return finish(p, '#1a0818');
}

/** Ground shockwave sent out when Thornhorn lands. */
function shockwave(frame) {
  const p = new Painter(14, 11);
  for (let x = 0; x < 14; x++) {
    const hgt = Math.round(3 + Math.abs(Math.sin((x + frame * 3) * 0.7)) * 6);
    for (let y = 11 - hgt; y < 11; y++) p.set(x, y, y === 11 - hgt ? '#ffffff' : y < 11 - hgt + 3 ? '#ffe14a' : '#ff9c3f');
  }
  return finish(p, '#7a2a10');
}

export function buildSprites() {
  const pair = (c) => ({ left: c, right: flipCanvas(c) });
  const s4 = buildSprites4();
  const { projectile4, deco4, ...rest4 } = s4;
  return {
    ...rest4,
    ...buildBossSprites(),
    grumbug: [pair(grumbug(0)), pair(grumbug(1))],
    grumbugSquashed: pair(grumbugSquashed()),
    pricklet: [pair(pricklet(0)), pair(pricklet(1))],
    boingo: [pair(boingo(0)), pair(boingo(1))],
    buzzwing: [pair(buzzwing(0)), pair(buzzwing(1))],
    shellback: [pair(shellback(0)), pair(shellback(1))],
    shell: [0, 1, 2, 3].map((f) => shellbackShell(f)),
    nutling: [pair(nutling(0)), pair(nutling(1))],
    moundmole: [pair(moundmole(0)), pair(moundmole(1))],
    mound: [mound(0), mound(1)],
    heart: heart(),
    life: lifeBadge(),
    growth: sprout(),
    spark: sparkFlower(0),
    sparkFrames: [sparkFlower(0), sparkFlower(1)],
    cape: goldenLeaf(),
    star: shineStar(0),
    starFrames: [shineStar(0), shineStar(1)],
    speed: zoomShoes(),
    projectile: {
      spark: [0, 1, 2, 3].map((f) => sparkShot(f)),
      acorn: [acorn(0), acorn(1)],
      wave: [shockwave(0), shockwave(1)],
      ...projectile4,
    },
    thornhorn: Object.fromEntries(
      ['walk0', 'walk1', 'windup', 'charge0', 'charge1', 'stun', 'crouch', 'leap', 'hurt'].map((k) => [k, pair(thornhorn(k))]),
    ),
    lift: {
      move: { l: liftPiece('move', 'l'), m: liftPiece('move', 'm'), r: liftPiece('move', 'r') },
      fall: { l: liftPiece('fall', 'l'), m: liftPiece('fall', 'm'), r: liftPiece('fall', 'r') },
    },
    spring: [springSprite(false), springSprite(true)],
    portal: [0, 1, 2, 3, 4, 5].map((f) => portalSprite(f)),
    capeOverlay: [0, 1, 2].map((f) => pair(capeSprite(f))),
    deco: {
      bush: bush(32, 16, 1),
      bigbush: bush(52, 26, 2),
      flowers: flowers(),
      tulips: tulips(),
      fence: fence(),
      tree: tree(),
      rock: rock(),
      mushrooms: mushrooms(),
      ...deco4,
    },
    checkpoint: { off: checkpointSprite(false, 0), on: [checkpointSprite(true, 0), checkpointSprite(true, 1)] },
    goal: [goalGate(0), goalGate(1)],
    sign: signSprite(),
    sparkle: sparkle(),
    poof: poof(),
  };
}
