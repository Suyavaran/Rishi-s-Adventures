// Tiny pixel-art painting toolkit. Everything is painted pixel by pixel into
// ImageData, so the results are crisp (no anti-aliasing) and fully original.

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

const hexCache = new Map();

export function hex(c) {
  if (typeof c !== 'string') return c;
  let v = hexCache.get(c);
  if (v) return v;
  const n = parseInt(c.slice(1), 16);
  v = c.length === 9 ? [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255] : [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
  hexCache.set(c, v);
  return v;
}

/** A pixel buffer with simple drawing primitives. */
export class Painter {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.px = new Uint8ClampedArray(w * h * 4);
  }

  set(x, y, color) {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h || !color) return;
    const c = hex(color);
    const i = (y * this.w + x) * 4;
    this.px[i] = c[0];
    this.px[i + 1] = c[1];
    this.px[i + 2] = c[2];
    this.px[i + 3] = c[3];
  }

  clear(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.px[(y * this.w + x) * 4 + 3] = 0;
  }

  get(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    const i = (y * this.w + x) * 4;
    return this.px[i + 3] ? [this.px[i], this.px[i + 1], this.px[i + 2], this.px[i + 3]] : null;
  }

  opaque(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return false;
    return this.px[(y * this.w + x) * 4 + 3] > 0;
  }

  rect(x, y, w, h, color) {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.set(xx, yy, typeof color === 'function' ? color(xx, yy) : color);
  }

  /**
   * Filled ellipse. `color` may be a string or a shader (nx, ny, x, y) -> color
   * where nx/ny are -1..1 positions inside the ellipse (for shading).
   */
  ellipse(cx, cy, rx, ry, color, clip) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x + 0.5 - cx) / rx;
        const ny = (y + 0.5 - cy) / ry;
        if (nx * nx + ny * ny <= 1) {
          if (clip && !clip(x, y)) continue;
          this.set(x, y, typeof color === 'function' ? color(nx, ny, x, y) : color);
        }
      }
    }
  }

  /** Draw from an array of strings using a palette {char: color}. */
  map(rows, palette, ox = 0, oy = 0) {
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const col = palette[row[x]];
        if (col) this.set(ox + x, oy + y, col);
      }
    });
  }

  /** Add a 1px outline around every opaque pixel (outside the shape). */
  outline(color, diagonal = false) {
    const src = new Uint8ClampedArray(this.px);
    const op = (x, y) => x >= 0 && y >= 0 && x < this.w && y < this.h && src[(y * this.w + x) * 4 + 3] > 0;
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (op(x, y)) continue;
        let n = op(x - 1, y) || op(x + 1, y) || op(x, y - 1) || op(x, y + 1);
        if (!n && diagonal) n = op(x - 1, y - 1) || op(x + 1, y - 1) || op(x - 1, y + 1) || op(x + 1, y + 1);
        if (n) this.set(x, y, color);
      }
    }
    return this;
  }

  toCanvas() {
    const c = makeCanvas(this.w, this.h);
    c.getContext('2d').putImageData(new ImageData(this.px, this.w, this.h), 0, 0);
    return c;
  }
}

/** Three-tone shader: light from the top-left. */
export function shade3(light, mid, dark) {
  return (nx, ny) => {
    const d = nx * 0.6 + ny * 0.8;
    return d < -0.35 ? light : d > 0.45 ? dark : mid;
  };
}

export function flipCanvas(src) {
  const c = makeCanvas(src.width, src.height);
  const g = c.getContext('2d');
  g.translate(src.width, 0);
  g.scale(-1, 1);
  g.drawImage(src, 0, 0);
  return c;
}

/** Deterministic hash noise in [0,1) for procedural textures. */
export function hash2(x, y, seed = 0) {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
