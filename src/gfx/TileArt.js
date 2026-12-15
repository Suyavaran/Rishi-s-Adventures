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

function paintGround(p, ox, oy, mask, variant, pal) {
  const [dl, dm, dd, dk] = pal.dirt;
  const [g0, g1, g2, g3] = pal.grass;
  const hasUp = mask & BIT.up;
  const hasRight = mask & BIT.right;
  const hasDown = mask & BIT.down;
  const hasLeft = mask & BIT.left;
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      // dirt with diagonal strata + pebbles
      const n = hash2(x + variant * 17, y + variant * 31, 7);
      let c = dm;
      if (((x + (y >> 1) * 3 + variant * 5) % 11) === 0) c = dd;
      if (n > 0.93) c = dl;
      else if (n < 0.06) c = dd;
      if (((x * 3 + y * 5 + variant * 7) % 23) === 0) c = dk;
      p.set(ox + x, oy + y, c);
    }
  }
  if (!hasUp) {
    // grass cap with a hanging fringe
    for (let x = 0; x < TILE; x++) {
      const fringe = 5 + Math.floor(hash2(x, variant, 3) * 3) + ((x + variant) % 4 === 0 ? 1 : 0);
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
        const n = hash2(x + 5, y + 11, 7);
        c = n > 0.93 ? dl : n < 0.06 ? dd : ((x * 3 + y * 5) % 23 === 0 ? dk : dm);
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

function paintBrick(p, ox, oy) {
  const mortar = '#5a2a12';
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const row = Math.floor(y / 4);
      const off = row % 2 ? 4 : 0;
      const bx = (x + off) % 8;
      let c = '#d9773c';
      if (y % 4 === 3 || bx === 7) c = mortar;
      else if (y % 4 === 0 || bx === 0) c = '#f5a865';
      else if (y % 4 === 2 && bx > 4) c = '#b65a26';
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

function paintStone(p, ox, oy) {
  bevelBlock(p, ox, oy, '#dfe4ee', '#a3abbd', '#6c7489', '#2c3040');
  for (let i = 4; i < 12; i++) p.set(ox + i, oy + 4, '#8a92a6');
  p.set(ox + 5, oy + 9, '#6c7489');
  p.set(ox + 6, oy + 10, '#6c7489');
  p.set(ox + 10, oy + 7, '#c3c9d6');
}

function paintPlatform(p, ox, oy, leftEnd, rightEnd) {
  for (let x = 0; x < TILE; x++) {
    p.set(ox + x, oy, '#3a1f10');
    p.set(ox + x, oy + 1, '#ffd08a');
    p.set(ox + x, oy + 2, '#e8a35a');
    p.set(ox + x, oy + 3, (x % 6 === 2) ? '#9a5a2a' : '#e8a35a');
    p.set(ox + x, oy + 4, '#b8743a');
    p.set(ox + x, oy + 5, '#3a1f10');
  }
  // support brackets
  for (const bx of [3, 12]) {
    p.set(ox + bx, oy + 6, '#7a4a22');
    p.set(ox + bx, oy + 7, '#5a3416');
  }
  if (leftEnd) for (let y = 0; y < 6; y++) p.set(ox, oy + y, '#3a1f10');
  if (rightEnd) for (let y = 0; y < 6; y++) p.set(ox + TILE - 1, oy + y, '#3a1f10');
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
function paintCanopy(p, ox, oy, leftEnd, rightEnd) {
  const g = ['#b4f07a', '#6cd24c', '#3eaa3c', '#1f6e2c'];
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

/**
 * Build the tileset canvas and a lookup. Layout (16px cells):
 *  row 0-3: ground masks 0..15 for variants 0..3
 *  row 4:   brick, gem x4, used, stone, platform x4 (none/left/right/both ends)
 *  row 5:   coin x4
 *  row 6:   slopes
 *  row 7:   thorns, canopy x4, trunk, gate
 */
export function buildTileset(theme = 'meadow') {
  const pal = MEADOW;
  const cols = 16;
  const rows = 8;
  const p = new Painter(cols * TILE, rows * TILE);
  for (let v = 0; v < 4; v++) for (let m = 0; m < 16; m++) paintGround(p, m * TILE, v * TILE, m, v, pal);
  const r4 = 4 * TILE;
  paintBrick(p, 0, r4);
  for (let f = 0; f < 4; f++) paintGem(p, (1 + f) * TILE, r4, f);
  paintUsed(p, 5 * TILE, r4);
  paintStone(p, 6 * TILE, r4);
  paintPlatform(p, 7 * TILE, r4, false, false);
  paintPlatform(p, 8 * TILE, r4, true, false);
  paintPlatform(p, 9 * TILE, r4, false, true);
  paintPlatform(p, 10 * TILE, r4, true, true);
  for (let f = 0; f < 4; f++) paintCoin(p, f * TILE, 5 * TILE, f);
  const r6 = 6 * TILE;
  SLOPES.forEach(([id, yl, yr], i) => paintSlope(p, i * TILE, r6, yl, yr, pal));
  const r7 = 7 * TILE;
  paintThorns(p, 0, r7);
  paintCanopy(p, 1 * TILE, r7, false, false);
  paintCanopy(p, 2 * TILE, r7, true, false);
  paintCanopy(p, 3 * TILE, r7, false, true);
  paintCanopy(p, 4 * TILE, r7, true, true);
  paintTrunk(p, 5 * TILE, r7);
  paintGate(p, 6 * TILE, r7);
  const canvas = p.toCanvas();

  const at = (cx, cy) => [cx * TILE, cy * TILE];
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
