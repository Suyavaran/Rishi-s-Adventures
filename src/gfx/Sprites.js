import { Painter, shade3, flipCanvas, hash2 } from './PixelArt.js';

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

export function buildSprites() {
  const pair = (c) => ({ left: c, right: flipCanvas(c) });
  return {
    grumbug: [pair(grumbug(0)), pair(grumbug(1))],
    grumbugSquashed: pair(grumbugSquashed()),
    pricklet: [pair(pricklet(0)), pair(pricklet(1))],
    boingo: [pair(boingo(0)), pair(boingo(1))],
    buzzwing: [pair(buzzwing(0)), pair(buzzwing(1))],
    heart: heart(),
    life: lifeBadge(),
    deco: {
      bush: bush(32, 16, 1),
      bigbush: bush(52, 26, 2),
      flowers: flowers(),
      tulips: tulips(),
      fence: fence(),
      tree: tree(),
      rock: rock(),
      mushrooms: mushrooms(),
    },
    checkpoint: { off: checkpointSprite(false, 0), on: [checkpointSprite(true, 0), checkpointSprite(true, 1)] },
    goal: [goalGate(0), goalGate(1)],
    sign: signSprite(),
    sparkle: sparkle(),
    poof: poof(),
  };
}
