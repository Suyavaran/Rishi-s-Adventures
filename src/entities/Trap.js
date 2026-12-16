import { TILE } from '../engine/constants.js';

/**
 * Mechanical traps and moving hazards (Phase 4). They cannot be defeated;
 * touching the dangerous part hurts Rishi (the star protects him).
 *
 *  spinner    - a chain of spiked balls turning around a fixed pivot block.
 *               { x, y, length (balls), speed (rad/s, sign = direction), angle }
 *  crusher    - a heavy stone block: waits up high, slams down when Rishi is
 *               underneath, rests, then grinds back up. Safe to stand on.
 *               { x, y, w (tiles, default 2), h (default 2) }
 *  flamejet   - a nozzle that blasts a column of fire up (or down) on a
 *               rhythm; it flickers just before it fires.
 *               { x, y, dir: 'up'|'down', length (tiles), on, off, phase }
 *  lavabubble - a blob of lava that leaps out of a lava pool and falls back.
 *               { x, y (the lava surface row), height (tiles), every, phase }
 */
export const TRAP_KINDS = ['spinner', 'crusher', 'flamejet', 'lavabubble'];

const BALL_R = 5;

export class Trap {
  constructor(e) {
    this.kind = e.kind;
    if (!TRAP_KINDS.includes(e.kind)) throw new Error(`Unknown trap: ${e.kind}`);
    this.def = e;
    this.tx = e.x;
    this.ty = e.y;
    this.t = 0;
    switch (e.kind) {
      case 'spinner':
        this.px = e.x * TILE + TILE / 2;
        this.py = e.y * TILE + TILE / 2;
        this.length = e.length ?? 4;
        this.speed = e.speed ?? 1.6;
        this.angle = e.angle ?? 0;
        break;
      case 'crusher': {
        const w = (e.w ?? 2) * TILE;
        const h = (e.h ?? 2) * TILE;
        this.x = e.x * TILE;
        this.y = e.y * TILE;
        this.w = w;
        this.h = h;
        this.homeY = this.y;
        this.prevX = this.x;
        this.prevY = this.y;
        this.mode = 'wait';
        this.modeT = 0;
        this.vy = 0;
        this.solidTop = true;
        this.isCrusher = true;
        break;
      }
      case 'flamejet':
        this.dir = e.dir === 'down' ? 1 : -1;
        this.length = e.length ?? 3;
        this.on = e.on ?? 1.2;
        this.off = e.off ?? 1.6;
        this.t = e.phase ?? 0;
        break;
      case 'lavabubble':
        this.height = (e.height ?? 4) * TILE;
        this.every = e.every ?? 2.6;
        this.t = e.phase ?? 0;
        this.baseY = e.y * TILE + 4;
        this.x = e.x * TILE + 2;
        this.y = this.baseY;
        this.w = 12;
        this.h = 12;
        this.vy = 0;
        this.up = false;
        break;
      default:
        break;
    }
  }

  /** Spinner ball centres. */
  balls() {
    // the same small arrays every call (read straight away, never kept)
    const out = this._balls || (this._balls = Array.from({ length: this.length }, () => [0, 0]));
    const c = Math.cos(this.angle);
    const sn = Math.sin(this.angle);
    for (let i = 1; i <= this.length; i++) {
      out[i - 1][0] = this.px + c * i * 10;
      out[i - 1][1] = this.py + sn * i * 10;
    }
    return out;
  }

  /** Flame jet phase: 'off' | 'warn' | 'on'. */
  get jetState() {
    const cyc = this.on + this.off;
    const ph = ((this.t % cyc) + cyc) % cyc;
    if (ph < this.off - 0.45) return 'off';
    if (ph < this.off) return 'warn';
    return 'on';
  }

  /** Flame column rectangle in world px (when on). */
  flameRect() {
    const x = this.tx * TILE + 3;
    const len = this.length * TILE;
    const y = this.dir < 0 ? this.ty * TILE - len : (this.ty + 1) * TILE;
    return { x, y, w: TILE - 6, h: len };
  }

  update(dt, map, player) {
    this.t += dt;
    switch (this.kind) {
      case 'spinner':
        this.angle += this.speed * dt;
        break;
      case 'crusher':
        this.updateCrusher(dt, map, player);
        break;
      case 'lavabubble': {
        // leap: rise with an initial speed so the apex is `height` above lava
        if (!this.up && this.t >= this.every) {
          this.t = 0;
          this.up = true;
          this.leapt = true; // read (and cleared) by the level for its sound
          this.vy = -Math.sqrt(2 * 600 * this.height);
        }
        if (this.up) {
          this.vy += 600 * dt;
          this.y += this.vy * dt;
          if (this.y >= this.baseY && this.vy > 0) {
            this.y = this.baseY;
            this.up = false;
            this.t = 0;
          }
        }
        break;
      }
      default:
        break;
    }
  }

  updateCrusher(dt, map, player) {
    this.prevX = this.x;
    this.prevY = this.y;
    this.modeT += dt;
    if (this.mode === 'wait') {
      const under = player && player.x + player.w > this.x - 6 && player.x < this.x + this.w + 6 && player.y > this.y;
      if (under && this.modeT > 0.5) {
        this.mode = 'shake';
        this.modeT = 0;
      }
    } else if (this.mode === 'shake') {
      if (this.modeT >= 0.3) {
        this.mode = 'fall';
        this.vy = 0;
      }
    } else if (this.mode === 'fall') {
      this.vy = Math.min(this.vy + 1600 * dt, 520);
      this.y += this.vy * dt;
      // stop on solid ground
      const tx0 = Math.floor(this.x / TILE);
      const tx1 = Math.floor((this.x + this.w - 1) / TILE);
      const ty = Math.floor((this.y + this.h) / TILE);
      let hit = this.y + this.h >= map.pixelHeight;
      for (let tx = tx0; tx <= tx1; tx++) if (map.isSolid(tx, ty)) hit = true;
      if (hit) {
        this.y = Math.min(ty * TILE, map.pixelHeight) - this.h;
        this.mode = 'rest';
        this.modeT = 0;
        this.landed = true;
      }
    } else if (this.mode === 'rest') {
      if (this.modeT >= 1.1) {
        this.mode = 'rise';
        this.modeT = 0;
      }
    } else if (this.mode === 'rise') {
      this.y = Math.max(this.homeY, this.y - 45 * dt);
      if (this.y <= this.homeY) {
        this.mode = 'wait';
        this.modeT = 0;
      }
    }
  }

  /**
   * Does this trap hurt a body (Rishi's hitbox) right now?
   */
  hurts(b) {
    switch (this.kind) {
      case 'spinner':
        for (const [x, y] of this.balls()) {
          const nx = Math.max(b.x, Math.min(x, b.x + b.w));
          const ny = Math.max(b.y, Math.min(y, b.y + b.h));
          if ((nx - x) ** 2 + (ny - y) ** 2 < BALL_R * BALL_R) return true;
        }
        return false;
      case 'crusher': {
        // only the falling underside is dangerous
        if (this.mode !== 'fall') return false;
        const overlapX = b.x + b.w > this.x + 2 && b.x < this.x + this.w - 2;
        return overlapX && b.y < this.y + this.h && b.y + b.h > this.y + this.h - 10;
      }
      case 'flamejet': {
        if (this.jetState !== 'on') return false;
        const r = this.flameRect();
        return b.x < r.x + r.w && b.x + b.w > r.x && b.y < r.y + r.h && b.y + b.h > r.y;
      }
      case 'lavabubble':
        return this.up && b.x < this.x + this.w && b.x + b.w > this.x && b.y < this.y + this.h && b.y + b.h > this.y;
      default:
        return false;
    }
  }
}
