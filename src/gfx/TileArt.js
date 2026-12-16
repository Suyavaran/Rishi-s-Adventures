import { Painter, hash2 } from './PixelArt.js';
import { T } from '../engine/Tiles.js';
import { TILE } from '../engine/constants.js';

/**
 * Procedurally painted 16x16 tileset (original art).
 * Ground is auto-tiled from its 4 neighbours (16 masks x 4 variants).
 */

const MEADOW = {
  dirt: ['#e0a066', '#c47c40', '#9a5a2a', '#6a3818'],
  grass: ['#b4f07a', '#6cd24c', '#3eaa3c', '#1f6e2c'],
  outline: '#3a1f10',
  style: 'dirt',
  brick: ['#d9773c', '#f5a865', '#b65a26', '#5a2a12'],
  stone: ['#dfe4ee', '#a3abbd', '#6c7489', '#2c3040'],
  plank: ['#ffd08a', '#e8a35a', '#b8743a', '#3a1f10'],
  spike: null, // bramble thorns
  leaf: ['#b4f07a', '#6cd24c', '#3eaa3c', '#1f6e2c'],
};

/**
 * One palette per world. `style` picks the fill pattern of ground tiles
 * (dirt strata, rock blocks, rippled sand, castle masonry); `capFlat`
 * gives ground an even top band instead of a hanging grass fringe;
 * `spike` recolours the thorn hazard (crystal, cactus, ice, iron spikes).
 */
export const THEMES = {
  meadow: MEADOW,
  cave: {
    dirt: ['#8a7aaa', '#5e5080', '#433864', '#2a2246'],
    grass: ['#b8fff0', '#5fe0c8', '#2fa89a', '#17605e'],
    outline: '#140f2a',
    style: 'rock',
    brick: ['#7a5cc0', '#a88ae8', '#523c96', '#22154e'],
    stone: ['#c6bee0', '#8e84ae', '#5e567c', '#241e3a'],
    plank: ['#d0fff6', '#7ae6d8', '#3aa69a', '#163a40'],
    spike: ['#e8d8ff', '#b08aff', '#6a48c8', '#3a2a6a', '#2a2050'],
    leaf: ['#b8fff0', '#5fe0c8', '#2fa89a', '#17605e'],
  },
  desert: {
    dirt: ['#f8dc98', '#e6b866', '#c48e40', '#8e5c26'],
    grass: ['#fff4c4', '#ffe492', '#f2c464', '#b0802c'],
    outline: '#5a3a14',
    style: 'sand',
    brick: ['#e0a050', '#f8c880', '#b07030', '#6a3a14'],
    stone: ['#f6e4b6', '#d8b880', '#a8844c', '#4a3414'],
    plank: ['#ffd08a', '#e8a35a', '#b8743a', '#3a1f10'],
    spike: ['#e8ffb0', '#7ac84a', '#3e8a34', '#2a5a24', '#1e4018'],
    leaf: ['#d0f08a', '#9ad04c', '#5a9a34', '#2e5a1e'],
  },
  ocean: {
    dirt: ['#f4e2aa', '#dcc080', '#b49456', '#7c6232'],
    grass: ['#c4fff0', '#6edcc8', '#36aa9c', '#1a6a66'],
    outline: '#243844',
    style: 'sand',
    brick: ['#ff8a7a', '#ffbcae', '#d0584a', '#6a2a24'],
    stone: ['#cce4ec', '#92b2c2', '#627e92', '#24344a'],
    plank: ['#eed6ac', '#caa878', '#9a784c', '#3a2814'],
    spike: ['#fff0f8', '#ff9ad0', '#d0508e', '#7a2a58', '#4a1a3a'],
    leaf: ['#c4fff0', '#6edcc8', '#36aa9c', '#1a6a66'],
  },
  forest: {
    dirt: ['#946446', '#6e462c', '#4c2e1a', '#2e180c'],
    grass: ['#a8e878', '#5cb84a', '#2e8240', '#184a26'],
    outline: '#1e1008',
    style: 'dirt',
    brick: ['#8a6a3a', '#b8945a', '#5a4220', '#2a1e0c'],
    stone: ['#bcd4a4', '#88a070', '#5a7048', '#24301a'],
    plank: ['#d8b070', '#b08040', '#805a28', '#2e1a0a'],
    spike: null,
    leaf: ['#a8e878', '#5cb84a', '#2e8240', '#184a26'],
  },
  snow: {
    dirt: ['#bccbe8', '#8ea2c8', '#667ca6', '#44587e'],
    grass: ['#ffffff', '#f2f8ff', '#d4e4f8', '#8aa8d0'],
    outline: '#22304e',
    style: 'rock',
    brick: ['#a8d8ff', '#e0f4ff', '#6aa8e0', '#2a4a7a'],
    stone: ['#eaf2ff', '#b2c6e2', '#7890b8', '#283a5a'],
    plank: ['#e4ecf4', '#b8c8d8', '#8898b0', '#2a3448'],
    spike: ['#ffffff', '#cdeeff', '#7ac0f0', '#4a7aa8', '#2a4a78'],
    leaf: ['#e8fff4', '#9ad8b8', '#4a9a7a', '#24584a'],
  },
  sky: {
    dirt: ['#e4b48c', '#c48e62', '#966242', '#643c24'],
    grass: ['#ccffa0', '#88e26c', '#4cb84c', '#2a7a3a'],
    outline: '#3a2414',
    style: 'dirt',
    brick: ['#f0c050', '#ffe090', '#c08a20', '#5a3a08'],
    stone: ['#ffffff', '#dde4f0', '#aab4c8', '#3a4258'],
    plank: ['#ffffff', '#e8eef8', '#b8c4d8', '#4a5470'],
    spike: ['#fff8c0', '#ffd84a', '#c08a20', '#6a4a10', '#4a3008'],
    leaf: ['#ccffa0', '#88e26c', '#4cb84c', '#2a7a3a'],
  },
  castle: {
    dirt: ['#6e6476', '#524a5a', '#3a3242', '#241e2c'],
    grass: ['#b0a4b8', '#8a7e96', '#62586c', '#3a3242'],
    outline: '#140e1a',
    style: 'brick',
    capFlat: true,
    brick: ['#8a4a3a', '#b0685a', '#5a2a20', '#1e0e0c'],
    stone: ['#9a92a8', '#6c6478', '#48424e', '#18141c'],
    plank: ['#c4c8d0', '#8a8e98', '#5a5e68', '#1a1c22'],
    spike: ['#f0f0f8', '#b8bcc8', '#7a7e8c', '#3a3640', '#262228'],
    leaf: ['#b0a4b8', '#8a7e96', '#62586c', '#3a3242'],
  },
};

const BIT = { up: 1, right: 2, down: 4, left: 8 };

const SLOPES = [
  [T.SLOPE_UP, 16, 0],
  [T.SLOPE_DOWN, 0, 16],
  [T.SLOPE_UP_LO, 16, 8],
  [T.SLOPE_UP_HI, 8, 0],
  [T.SLOPE_DOWN_HI, 0, 8],
  [T.SLOPE_DOWN_LO, 8, 16],
];

/** Tiles that auto-tile as ground (fake walls must look exactly like it). */
const GROUNDISH = new Set([T.GROUND, T.FAKE_WALL]);

/** Fill colour of a ground pixel for a theme style. */
function groundFill(style, x, y, variant, dirt) {
  const [dl, dm, dd, dk] = dirt;
  const n = hash2(x + variant * 17, y + variant * 31, 7);
  switch (style) {
    case 'rock': {
      // big blocky stones with dark seams
      const row = Math.floor((y + variant * 3) / 6);
      const sx = (x + (row % 2) * 5 + variant * 3) % 10;
      const sy = (y + variant * 3) % 6;
      if (sx === 0 || sy === 0) return dd;
      if (sx === 1 || sy === 1) return n > 0.5 ? dl : dm;
      return n > 0.95 ? dl : n < 0.05 ? dk : dm;
    }
    case 'sand': {
      // wind ripples
      const w = Math.round(Math.sin((x + variant * 5) * 0.55) * 1.4);
      if ((y + w + variant * 2) % 6 === 0) return dl;
      if ((y + w + variant * 2) % 6 === 1) return n > 0.4 ? dm : dd;
      return n > 0.96 ? dd : n < 0.03 ? dk : dm;
    }
    case 'brick': {
      const row = Math.floor(y / 5);
      const bx = (x + (row % 2) * 4 + variant * 2) % 8;
      if (y % 5 === 4 || bx === 7) return dk;
      if (y % 5 === 0 || bx === 0) return dl;
      return n > 0.9 ? dd : dm;
    }
    default: {
      // dirt with diagonal strata + pebbles
      let c = dm;
      if (((x + (y >> 1) * 3 + variant * 5) % 11) === 0) c = dd;
      if (n > 0.93) c = dl;
      else if (n < 0.06) c = dd;
      if (((x * 3 + y * 5 + variant * 7) % 23) === 0) c = dk;
      return c;
    }
  }
}

function paintGround(p, ox, oy, mask, variant, pal) {
  const [dl, dm, dd, dk] = pal.dirt;
  const [g0, g1, g2, g3] = pal.grass;
  const hasUp = mask & BIT.up;
  const hasRight = mask & BIT.right;
  const hasDown = mask & BIT.down;
  const hasLeft = mask & BIT.left;
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      p.set(ox + x, oy + y, groundFill(pal.style, x, y, variant, pal.dirt));
    }
  }
  if (!hasUp) {
    // grass cap with a hanging fringe
    for (let x = 0; x < TILE; x++) {
      const fringe = pal.capFlat ? 4 : 5 + Math.floor(hash2(x, variant, 3) * 3) + ((x + variant) % 4 === 0 ? 1 : 0);
      for (let y = 0; y < fringe; y++) {
        let c = y === 0 ? g3 : y === 1 ? g0 : y < 3 ? g1 : g2;
        if (y === fringe - 1) c = g3;
        p.set(ox + x, oy + y, c);
      }
      if (hash2(x, variant, 9) > 0.8) p.set(ox + x, oy + 2, g0);
    }
  }
  if (!hasLeft) {
    for (let y = 0; y < TILE; y++) {
      p.set(ox, oy + y, hasUp || y > 5 ? pal.outline : g3);
      if (y > 5 || hasUp) p.set(ox + 1, oy + y, dd);
    }
    if (!hasUp) p.clear(ox, oy);
  }
  if (!hasRight) {
    for (let y = 0; y < TILE; y++) {
      p.set(ox + TILE - 1, oy + y, hasUp || y > 5 ? pal.outline : g3);
      if (y > 5 || hasUp) p.set(ox + TILE - 2, oy + y, dd);
    }
    if (!hasUp) p.clear(ox + TILE - 1, oy);
  }
  if (!hasDown) {
    for (let x = 0; x < TILE; x++) {
      p.set(ox + x, oy + TILE - 1, pal.outline);
      p.set(ox + x, oy + TILE - 2, dd);
    }
  }
}

/** A slope tile: ground below the surface line, a grass band along it. */
function paintSlope(p, ox, oy, yl, yr, pal) {
  const [dl, dm, dd, dk] = pal.dirt;
  const [g0, g1, g2, g3] = pal.grass;
  for (let x = 0; x < TILE; x++) {
    const s = Math.round(yl + ((yr - yl) * (x + 0.5)) / TILE);
    const fringe = 5 + Math.floor(hash2(x, yl + yr, 3) * 2);
    for (let y = s; y < TILE; y++) {
      const d = y - s;
      let c;
      if (d === 0) c = g3;
      else if (d === 1) c = g0;
      else if (d < 3) c = g1;
      else if (d < fringe) c = g2;
      else if (d === fringe) c = g3;
      else {
        c = groundFill(pal.style, x, y, 1, [dl, dm, dd, dk]);
      }
      p.set(ox + x, oy + y, c);
    }
    // a little tuft every few pixels
    if (s > 0 && hash2(x, yl, 9) > 0.78) p.set(ox + x, oy + s - 1, g1);
  }
}

function bevelBlock(p, ox, oy, light, mid, dark, outline) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      let c = mid;
      if (x === 0 || y === 0 || x === TILE - 1 || y === TILE - 1) c = outline;
      else if (x === 1 || y === 1) c = light;
      else if (x === TILE - 2 || y === TILE - 2) c = dark;
      p.set(ox + x, oy + y, c);
    }
  }
}

function paintBrick(p, ox, oy, pal = MEADOW.brick) {
  const [base, light, dark, mortar] = pal;
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const row = Math.floor(y / 4);
      const off = row % 2 ? 4 : 0;
      const bx = (x + off) % 8;
      let c = base;
      if (y % 4 === 3 || bx === 7) c = mortar;
      else if (y % 4 === 0 || bx === 0) c = light;
      else if (y % 4 === 2 && bx > 4) c = dark;
      p.set(ox + x, oy + y, c);
    }
  }
}

function paintGem(p, ox, oy, frame) {
  bevelBlock(p, ox, oy, '#b9c6ff', '#5d6ff0', '#3240b0', '#171a4f');
  // diagonal gloss
  for (let i = 2; i < 7; i++) p.set(ox + i, oy + 9 - i, '#8696ff');
  // sparkle star emblem, pulsing
  const cx = ox + 8;
  const cy = oy + 8;
  const big = frame % 2 === 0;
  const star = frame === 1 || frame === 3 ? '#fff6b0' : '#ffffff';
  p.set(cx, cy, star);
  p.set(cx - 1, cy, star);
  p.set(cx, cy - 1, star);
  p.set(cx - 1, cy - 1, star);
  const arm = big ? 3 : 2;
  for (let i = 1; i <= arm; i++) {
    p.set(cx + i - 1, cy - 1, '#ffe14a');
    p.set(cx - 1 - i, cy - 1, '#ffe14a');
    p.set(cx - 1, cy - 1 - i, '#ffe14a');
    p.set(cx - 1, cy + i - 1, '#ffe14a');
    p.set(cx + i - 1, cy, '#ffd23f');
    p.set(cx - 1 - i, cy, '#ffd23f');
    p.set(cx, cy - 1 - i, '#ffd23f');
    p.set(cx, cy + i - 1, '#ffd23f');
  }
  // rivets
  for (const [x, y] of [[3, 3], [12, 3], [3, 12], [12, 12]]) p.set(ox + x, oy + y, '#2a3490');
}

function paintUsed(p, ox, oy) {
  bevelBlock(p, ox, oy, '#c89a6a', '#9a6e44', '#6e4a2a', '#2e1a0c');
  for (const [x, y] of [[3, 3], [12, 3], [3, 12], [12, 12]]) {
    p.set(ox + x, oy + y, '#3e2614');
    p.set(ox + x - 1, oy + y - 1, '#e0b888');
  }
}

function paintStone(p, ox, oy, pal = MEADOW.stone) {
  const [l, m, d, o] = pal;
  bevelBlock(p, ox, oy, l, m, d, o);
  for (let i = 4; i < 12; i++) p.set(ox + i, oy + 4, d);
  p.set(ox + 5, oy + 9, d);
  p.set(ox + 6, oy + 10, d);
  p.set(ox + 10, oy + 7, l);
}

function paintPlatform(p, ox, oy, leftEnd, rightEnd, pal = MEADOW.plank) {
  const [hi, mid, low, out] = pal;
  for (let x = 0; x < TILE; x++) {
    p.set(ox + x, oy, out);
    p.set(ox + x, oy + 1, hi);
    p.set(ox + x, oy + 2, mid);
    p.set(ox + x, oy + 3, x % 6 === 2 ? low : mid);
    p.set(ox + x, oy + 4, low);
    p.set(ox + x, oy + 5, out);
  }
  // support brackets
  for (const bx of [3, 12]) {
    p.set(ox + bx, oy + 6, low);
    p.set(ox + bx, oy + 7, out);
  }
  if (leftEnd) for (let y = 0; y < 6; y++) p.set(ox, oy + y, out);
  if (rightEnd) for (let y = 0; y < 6; y++) p.set(ox + TILE - 1, oy + y, out);
}

function paintCoin(p, ox, oy, frame) {
  const rx = [5.5, 4, 1.6, 4][frame];
  const cx = ox + 8;
  const cy = oy + 8;
  p.ellipse(cx, cy, rx + 1, 7.5, '#5a3a00');
  p.ellipse(cx, cy, rx, 6.5, (nx, ny) => (nx * 0.7 + ny * 0.7 < -0.35 ? '#fff4a8' : nx + ny > 0.6 ? '#d08e12' : '#f8c838'));
  if (frame === 0) {
    // embossed star
    for (const [x, y] of [[0, -3], [0, -2], [-1, -1], [0, -1], [1, -1], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [-1, 2], [1, 2]]) p.set(cx + x - 0.5, cy + y, '#c98a12');
  } else if (frame !== 2) {
    for (let y = -3; y <= 3; y++) p.set(cx - 0.5, cy + y, '#c98a12');
  }
}

/** Bramble: a tangle of dark vines with pale thorns pointing up and out. */
/** Themed spike block (crystal, cactus, ice, iron...). */
function paintSpikes(p, ox, oy, c) {
  const [hi, mid, dark, base1, base2] = c;
  for (let y = 7; y < TILE; y++) for (let x = 0; x < TILE; x++) p.set(ox + x, oy + y, (x + y) % 5 === 0 ? base2 : base1);
  for (let x = 0; x < TILE; x++) p.set(ox + x, oy + 7, dark);
  // four spikes on top, two on each side
  for (let i = 0; i < 4; i++) {
    const bx = ox + i * 4;
    for (let k = 0; k < 7; k++) {
      const half = Math.floor(k / 3.5);
      const y = oy + k;
      for (let dx = 0; dx <= half; dx++) {
        p.set(bx + 1 - dx + 1, y, dx === 0 ? hi : mid);
        p.set(bx + 2 + dx, y, dx === half ? dark : mid);
      }
    }
    p.set(bx + 2, oy, hi);
  }
  for (const y of [9, 13]) {
    p.set(ox, oy + y, hi);
    p.set(ox + TILE - 1, oy + y + 1, hi);
  }
}

function paintThorns(p, ox, oy) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const n = hash2(x, y, 13);
      let c = (x + y * 2) % 7 < 2 ? '#1e4a28' : (x * 2 + y) % 9 < 2 ? '#4a7a2c' : '#2e6330';
      if (n > 0.9) c = '#163a20';
      p.set(ox + x, oy + y, c);
    }
  }
  // top row of thorns (the dangerous side)
  for (let i = 0; i < 4; i++) {
    const bx = ox + 1 + i * 4;
    p.set(bx + 1, oy, '#f4e6d0');
    p.set(bx + 1, oy + 1, '#e8c8a8');
    p.set(bx, oy + 2, '#c86a8a');
    p.set(bx + 2, oy + 2, '#c86a8a');
    p.set(bx + 1, oy + 2, '#a8506e');
  }
  // side thorns
  for (const y of [5, 11]) {
    p.set(ox, oy + y, '#f4e6d0');
    p.set(ox + TILE - 1, oy + y + 2, '#f4e6d0');
  }
  // a little pink bud
  p.set(ox + 7, oy + 8, '#ff8ab0');
  p.set(ox + 8, oy + 8, '#ffb0cc');
  p.set(ox + 7, oy + 9, '#d0507a');
}

/** Treetop canopy: a rounded band of leaves you can jump up through. */
function paintCanopy(p, ox, oy, leftEnd, rightEnd, g = MEADOW.leaf) {
  for (let x = 0; x < TILE; x++) {
    let top = 0;
    if (leftEnd && x < 3) top = 3 - x;
    if (rightEnd && x > TILE - 4) top = x - (TILE - 4);
    const depth = 9 + Math.round(hash2(x, 1, 5) * 2) - (leftEnd && x < 2 ? 3 : 0) - (rightEnd && x > TILE - 3 ? 3 : 0);
    for (let y = top; y < depth; y++) {
      let c = y === top ? g[3] : y === top + 1 ? g[0] : y < top + 4 ? g[1] : g[2];
      if (y > top + 1 && hash2(x, y, 21) > 0.82) c = g[0];
      if (y === depth - 1) c = g[3];
      p.set(ox + x, oy + y, c);
    }
  }
  // berries
  if (!leftEnd && !rightEnd) {
    p.set(ox + 5, oy + 5, '#ff5a7a');
    p.set(ox + 11, oy + 6, '#ff5a7a');
  }
}

/** Tree trunk seen behind the action (not solid). */
function paintTrunk(p, ox, oy) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 2; x < 14; x++) {
      let c = '#8a5a32';
      if (x === 2 || x === 13) c = '#3a2412';
      else if (x === 3 || (x === 8 && y % 6 < 4)) c = '#6a4224';
      else if (x === 11 || x === 5) c = '#a8743e';
      if ((x + y * 3) % 17 === 0) c = '#5a361a';
      p.set(ox + x, oy + y, c);
    }
  }
}

/** Boss gate: iron bars with a thorn emblem. */
function paintGate(p, ox, oy) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const bar = x % 5;
      let c = null;
      if (bar === 1) c = '#5a6072';
      else if (bar === 2) c = '#9aa2b8';
      else if (bar === 3) c = '#3a3e4c';
      if (y === 6 || y === 7) c = y === 6 ? '#b8862a' : '#7a5418';
      if (c) p.set(ox + x, oy + y, c);
    }
  }
  p.set(ox + 7, oy + 5, '#ffe14a');
  p.set(ox + 8, oy + 5, '#ffe14a');
}


// ------------------------------------------------------------ Phase 4 tiles

function paintIce(p, ox, oy) {
  bevelBlock(p, ox, oy, '#f0fbff', '#a8dcff', '#6aa8e0', '#2a4a7a');
  for (let i = 0; i < 6; i++) p.set(ox + 3 + i, oy + 9 - i, '#ffffff');
  for (let i = 0; i < 3; i++) p.set(ox + 9 + i, oy + 12 - i, '#e0f4ff');
}

function paintCrystal(p, ox, oy) {
  bevelBlock(p, ox, oy, '#e6d4ff', '#9a74f0', '#5e3cb8', '#22154e');
  // facets
  for (let i = 2; i < 14; i++) {
    p.set(ox + i, oy + Math.abs(8 - i) + 1, '#c8b0ff');
  }
  p.set(ox + 8, oy + 5, '#ffffff');
  p.set(ox + 7, oy + 6, '#ffffff');
}

function paintQuicksand(p, ox, oy, top, frame) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const swirl = Math.sin((x + frame * 4) * 0.6 + y * 0.9) + Math.sin(y * 0.5 - frame * 1.5);
      let c = swirl > 1.1 ? '#e8c27a' : swirl < -1.1 ? '#a8783e' : '#c89a56';
      if (top && y < 2) c = y === 0 ? '#f4d896' : '#dcb06a';
      p.set(ox + x, oy + y, c);
    }
  }
  if (top) for (let x = (frame * 5) % 16, k = 0; k < 3; k++, x = (x + 6) % 16) p.set(ox + x, oy + 1, '#fff0c0');
}

function paintLava(p, ox, oy, top, frame) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const w = Math.sin((x + frame * 4) * 0.5) * 1.5;
      if (top && y < 3 + w) continue;
      const glow = Math.sin((x - frame * 3) * 0.7 + y * 0.6) + Math.sin(y * 0.8 + frame * 1.6);
      let c = glow > 1 ? '#ffd84a' : glow < -1 ? '#c8281c' : '#ff6a1c';
      if (top && y < 5 + w) c = '#ffe680';
      p.set(ox + x, oy + y, c);
    }
  }
}

function paintVine(p, ox, oy, v) {
  for (let y = 0; y < TILE; y++) {
    const x = 7 + Math.round(Math.sin((y + v * 8) * 0.4) * 1.5);
    p.set(ox + x, oy + y, '#2e7e3a');
    p.set(ox + x + 1, oy + y, '#5cb84a');
    p.set(ox + x + 2, oy + y, '#1e4a26');
  }
  // leaves
  const ly = v ? 3 : 10;
  for (const [dx, dy, c] of [[3, 0, '#88e26c'], [4, 0, '#5cb84a'], [4, 1, '#2e8240'], [5, 1, '#5cb84a'], [11, 4, '#88e26c'], [12, 4, '#5cb84a'], [11, 5, '#2e8240'], [10, 5, '#5cb84a']]) {
    p.set(ox + dx, oy + ((ly + dy) % TILE), c);
  }
}

/** Bouncy mushroom cap: red with white spots; rounded ends. */
function paintBounce(p, ox, oy, l, r) {
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      if (y >= 11) {
        // stem under the middle
        if (!l && !r ? x > 3 && x < 12 : l && r ? x > 4 && x < 11 : false) p.set(ox + x, oy + y, x === 4 || x === 5 ? '#c8b89a' : '#f0e4c8');
        continue;
      }
      if (l && x + y < 4) continue;
      if (r && TILE - 1 - x + y < 4) continue;
      let c = y < 2 ? '#ff8a8a' : y > 8 ? '#a8202c' : '#e83a46';
      if ((l && x + y === 4) || (r && TILE - 1 - x + y === 4) || y === 0 || y === 10) c = '#5a0e18';
      p.set(ox + x, oy + y, c);
    }
  }
  for (const [x, y] of [[5, 4], [6, 4], [5, 5], [11, 6], [12, 6], [1, 7], [9, 2]]) p.set(ox + x, oy + y, '#ffffff');
}

/** Cloud platform (one-way). */
function paintCloud(p, ox, oy, l, r) {
  for (let y = 0; y < 10; y++) {
    for (let x = 0; x < TILE; x++) {
      const bump = 1.5 + Math.sin((x + ox) * 0.7) * 1.2;
      if (y < bump) continue;
      if (l && (x - 6) ** 2 / 36 + (y - 5) ** 2 / 25 > 1 && x < 6) continue;
      if (r && (x - 9) ** 2 / 36 + (y - 5) ** 2 / 25 > 1 && x > 9) continue;
      p.set(ox + x, oy + y, y > 7 ? '#c8d8f4' : y < bump + 1.5 ? '#ffffff' : '#eef4ff');
    }
  }
}

/**
 * Build the tileset canvas and a lookup. Layout (16px cells):
 *  row 0-3: ground masks 0..15 for variants 0..3
 *  row 4:   brick, gem x4, used, stone, platform x4 (none/left/right/both ends)
 *  row 5:   coin x4
 *  row 6:   slopes
 *  row 7:   thorns, canopy x4, trunk, gate
 *  row 8:   ice, crystal, quicksand top x2, quicksand, vine x2, lava top x4,
 *           lava x2
 *  row 9:   bounce x4 (none/left/right/both ends), cloud x4
 */
export function buildTileset(theme = 'meadow') {
  const pal = THEMES[theme] || MEADOW;
  const cols = 16;
  const rows = 10;
  const p = new Painter(cols * TILE, rows * TILE);
  for (let v = 0; v < 4; v++) for (let m = 0; m < 16; m++) paintGround(p, m * TILE, v * TILE, m, v, pal);
  const r4 = 4 * TILE;
  paintBrick(p, 0, r4, pal.brick);
  for (let f = 0; f < 4; f++) paintGem(p, (1 + f) * TILE, r4, f);
  paintUsed(p, 5 * TILE, r4);
  paintStone(p, 6 * TILE, r4, pal.stone);
  paintPlatform(p, 7 * TILE, r4, false, false, pal.plank);
  paintPlatform(p, 8 * TILE, r4, true, false, pal.plank);
  paintPlatform(p, 9 * TILE, r4, false, true, pal.plank);
  paintPlatform(p, 10 * TILE, r4, true, true, pal.plank);
  for (let f = 0; f < 4; f++) paintCoin(p, f * TILE, 5 * TILE, f);
  const r6 = 6 * TILE;
  SLOPES.forEach(([id, yl, yr], i) => paintSlope(p, i * TILE, r6, yl, yr, pal));
  const r7 = 7 * TILE;
  if (pal.spike) paintSpikes(p, 0, r7, pal.spike);
  else paintThorns(p, 0, r7);
  paintCanopy(p, 1 * TILE, r7, false, false, pal.leaf);
  paintCanopy(p, 2 * TILE, r7, true, false, pal.leaf);
  paintCanopy(p, 3 * TILE, r7, false, true, pal.leaf);
  paintCanopy(p, 4 * TILE, r7, true, true, pal.leaf);
  paintTrunk(p, 5 * TILE, r7);
  paintGate(p, 6 * TILE, r7);
  const r8 = 8 * TILE;
  paintIce(p, 0, r8);
  paintCrystal(p, TILE, r8);
  paintQuicksand(p, 2 * TILE, r8, true, 0);
  paintQuicksand(p, 3 * TILE, r8, true, 1);
  paintQuicksand(p, 4 * TILE, r8, false, 0);
  paintVine(p, 5 * TILE, r8, 0);
  paintVine(p, 6 * TILE, r8, 1);
  for (let f = 0; f < 4; f++) paintLava(p, (7 + f) * TILE, r8, true, f);
  for (let f = 0; f < 2; f++) paintLava(p, (11 + f) * TILE, r8, false, f * 2);
  const r9 = 9 * TILE;
  for (let k = 0; k < 4; k++) paintBounce(p, k * TILE, r9, !!(k & 1), !!(k & 2));
  for (let k = 0; k < 4; k++) paintCloud(p, (4 + k) * TILE, r9, !!(k & 1), !!(k & 2));
  const canvas = p.toCanvas();

  // source cells are made once and shared (the renderer asks every frame)
  const cells = [];
  const at = (cx, cy) => cells[cy * 64 + cx] || (cells[cy * 64 + cx] = [cx * TILE, cy * TILE]);
  return {
    canvas,
    theme,
    ground: (mask, variant) => at(mask, variant),
    [T.BRICK]: at(0, 4),
    gem: (frame) => at(1 + (frame % 4), 4),
    [T.USED]: at(5, 4),
    [T.STONE]: at(6, 4),
    platform: (l, r) => at(7 + (l ? 1 : 0) + (r ? 2 : 0), 4),
    coin: (frame) => at(frame % 4, 5),
    ...Object.fromEntries(SLOPES.map(([id], i) => [id, at(i, 6)])),
    [T.THORNS]: at(0, 7),
    canopy: (l, r) => at(1 + (l ? 1 : 0) + (r ? 2 : 0), 7),
    [T.TRUNK]: at(5, 7),
    [T.GATE]: at(6, 7),
    [T.ICE]: at(0, 8),
    [T.CRYSTAL]: at(1, 8),
    quicksand: (top, frame) => (top ? at(2 + (frame % 2), 8) : at(4, 8)),
    vine: (v) => at(5 + (v % 2), 8),
    lava: (top, frame) => (top ? at(7 + (frame % 4), 8) : at(11 + (frame % 2), 8)),
    bounce: (l, r) => at((l ? 1 : 0) + (r ? 2 : 0), 9),
    cloud: (l, r) => at(4 + (l ? 1 : 0) + (r ? 2 : 0), 9),
  };
}

/** Pre-compute ground auto-tile masks for a TileMap. */
export function groundMasks(map) {
  const masks = new Uint8Array(map.width * map.height);
  const isG = (x, y) => {
    if (x < 0 || x >= map.width) return true;
    if (y >= map.height) return true;
    if (y < 0) return false;
    const id = map.data[y * map.width + x];
    return GROUNDISH.has(id) || map.isSlope(x, y);
  };
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (!GROUNDISH.has(map.data[y * map.width + x])) continue;
      masks[y * map.width + x] =
        (isG(x, y - 1) ? BIT.up : 0) | (isG(x + 1, y) ? BIT.right : 0) | (isG(x, y + 1) ? BIT.down : 0) | (isG(x - 1, y) ? BIT.left : 0);
    }
  }
  return masks;
}
