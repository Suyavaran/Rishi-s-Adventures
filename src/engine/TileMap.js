import { TILE } from './constants.js';
import { T, TILE_DEFS, CHAR_TO_TILE, slopeSurface, LIQUID, FLOW_NAMES } from './Tiles.js';

/**
 * Grid of tiles in world space. Columns outside the map are treated as solid
 * walls (Rishi cannot leave the level sideways); rows above the map are open
 * sky and rows below are a bottomless pit.
 */
export class TileMap {
  constructor(width, height, data) {
    this.width = width;
    this.height = height;
    this.data = data || new Uint8Array(width * height);
    this.pixelWidth = width * TILE;
    this.pixelHeight = height * TILE;
    /** Visual bump offsets keyed by tile index -> remaining time. */
    this.bumps = new Map();
    /** Water layer (see LIQUID). */
    this.liquid = new Uint8Array(width * height);
    this.hasWater = false;
  }

  /** Build the map for a level: tiles + water layer. */
  static fromLevel(level) {
    const map = TileMap.fromRows(level.rows, level.legend || {});
    map.addWater(level.water || []);
    return map;
  }

  /** Fill water rectangles (tile units). Solid tiles stay dry. */
  addWater(rects) {
    for (const r of rects) {
      const v = FLOW_NAMES[r.flow] || LIQUID.STILL;
      for (let ty = r.y; ty < r.y + r.h; ty++) {
        for (let tx = r.x; tx < r.x + r.w; tx++) {
          if (!this.inBounds(tx, ty)) continue;
          this.liquid[ty * this.width + tx] = v;
          this.hasWater = true;
        }
      }
    }
  }

  /** Water value at tile (tx, ty). */
  waterAt(tx, ty) {
    if (!this.hasWater || !this.inBounds(tx, ty)) return LIQUID.NONE;
    return this.liquid[ty * this.width + tx];
  }

  /** Water value at world point (x, y). */
  waterAtPx(x, y) {
    return this.waterAt(Math.floor(x / TILE), Math.floor(y / TILE));
  }

  /** Tile id at world point. */
  tileAtPx(x, y) {
    return this.get(Math.floor(x / TILE), Math.floor(y / TILE));
  }

  static fromRows(rows, legend = {}) {
    const height = rows.length;
    const width = Math.max(...rows.map((r) => r.length));
    const map = new TileMap(width, height);
    for (let y = 0; y < height; y++) {
      const row = rows[y];
      for (let x = 0; x < width; x++) {
        const ch = row[x] ?? '.';
        const name = legend[ch];
        let id = CHAR_TO_TILE[ch];
        if (name) {
          const found = Object.entries(TILE_DEFS).find(([, d]) => d.name === name);
          if (found) id = Number(found[0]);
        }
        map.data[y * width + x] = id ?? T.EMPTY;
      }
    }
    return map;
  }

  inBounds(tx, ty) {
    return tx >= 0 && ty >= 0 && tx < this.width && ty < this.height;
  }

  get(tx, ty) {
    if (tx < 0 || tx >= this.width) return T.STONE; // side walls
    if (ty < 0 || ty >= this.height) return T.EMPTY;
    return this.data[ty * this.width + tx];
  }

  set(tx, ty, id) {
    if (this.inBounds(tx, ty)) this.data[ty * this.width + tx] = id;
  }

  def(tx, ty) {
    return TILE_DEFS[this.get(tx, ty)] || TILE_DEFS[T.EMPTY];
  }

  isSolid(tx, ty) {
    return !!this.def(tx, ty).solid;
  }

  /** Solid, one-way or slope: something you can stand on. */
  isStandable(tx, ty) {
    const d = this.def(tx, ty);
    return !!(d.solid || d.oneWay || d.slope);
  }

  isSlope(tx, ty) {
    return !!this.def(tx, ty).slope;
  }

  /**
   * World y of the floor surface for a body whose feet are in tile row ty at
   * world x: the slope surface on a slope tile, otherwise the bottom of row ty.
   */
  floorY(x, ty) {
    const tx = Math.floor(x / TILE);
    const d = this.def(tx, ty);
    if (d.slope) return slopeSurface(d, tx, ty, x, TILE);
    return (ty + 1) * TILE;
  }

  bump(tx, ty, duration = 0.18) {
    this.bumps.set(ty * this.width + tx, duration);
  }

  updateBumps(dt) {
    for (const [k, t] of this.bumps) {
      const nt = t - dt;
      if (nt <= 0) this.bumps.delete(k);
      else this.bumps.set(k, nt);
    }
  }

  /** Visual vertical offset (pixels, negative = up) of a bumped tile. */
  bumpOffset(tx, ty) {
    const t = this.bumps.get(ty * this.width + tx);
    if (t === undefined) return 0;
    const p = 1 - t / 0.18;
    return -Math.round(Math.sin(p * Math.PI) * 5);
  }

  countTiles(id) {
    let n = 0;
    for (let i = 0; i < this.data.length; i++) if (this.data[i] === id) n++;
    return n;
  }
}
