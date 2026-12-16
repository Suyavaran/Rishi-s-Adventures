import { TILE } from '../engine/constants.js';

/**
 * Moving platforms and springboards. Both are one-way "solid tops" that
 * moveBody() lands bodies on (see Collision.landOnPlatforms); LevelState
 * carries whoever stands on a moving platform along with it.
 *
 * Level JSON:
 *   { "type": "platform", "x": 10, "y": 8, "w": 3, "path": "h", "range": 5, "period": 4, "phase": 0 }
 *     path  "h"      - slides right `range` tiles and back (negative = left)
 *           "v"      - slides down `range` tiles and back (negative = up)
 *           "circle" - circles around (x, y) with radius `range` tiles
 *           "fall"   - stays put until stood on, then drops; respawns later
 *     w     width in tiles (default 3); period = seconds per cycle
 *   { "type": "spring", "x": 20, "y": 9 }   - springboard standing in tile (x, y)
 */
export const PLATFORM_PATHS = ['h', 'v', 'circle', 'fall'];

const FALL_DELAY = 0.35;
const FALL_GRAVITY = 700;
const FALL_MAX = 320;
const RESPAWN_TIME = 3;

export class Platform {
  constructor(def) {
    this.path = def.path || 'h';
    this.tilesW = def.w || 3;
    this.w = this.tilesW * TILE;
    this.h = 8;
    this.range = (def.range ?? 4) * TILE;
    this.period = def.period || 4;
    this.phase = def.phase || 0;
    this.homeX = def.x * TILE;
    this.homeY = def.y * TILE;
    this.x = this.homeX;
    this.y = this.homeY;
    this.prevX = this.x;
    this.prevY = this.y;
    this.vy = 0;
    this.state = 'idle'; // fall platforms: idle | shaking | falling | gone
    this.stateT = 0;
    this.riderT = 0;
    this.solidTop = true;
    this.place(0);
    this.prevX = this.x;
    this.prevY = this.y;
  }

  /** Position on its path at level time t (moving platforms). */
  place(t) {
    const a = ((t / this.period + this.phase) % 1) * Math.PI * 2;
    if (this.path === 'h') this.x = this.homeX + this.range * (0.5 - 0.5 * Math.cos(a));
    else if (this.path === 'v') this.y = this.homeY + this.range * (0.5 - 0.5 * Math.cos(a));
    else if (this.path === 'circle') {
      this.x = this.homeX + Math.cos(a) * this.range;
      this.y = this.homeY + Math.sin(a) * this.range;
    }
  }

  /** `hasRider`: was something standing on it at the end of the last step. */
  update(dt, t, hasRider, mapPixelHeight) {
    this.prevX = this.x;
    this.prevY = this.y;
    if (this.path !== 'fall') {
      this.place(t);
      return;
    }
    this.stateT += dt;
    switch (this.state) {
      case 'idle':
        this.riderT = hasRider ? this.riderT + dt : 0;
        if (this.riderT > 0) {
          this.state = 'shaking';
          this.stateT = 0;
        }
        break;
      case 'shaking':
        if (this.stateT >= FALL_DELAY) {
          this.state = 'falling';
          this.stateT = 0;
          this.vy = 0;
        }
        break;
      case 'falling':
        this.vy = Math.min(this.vy + FALL_GRAVITY * dt, FALL_MAX);
        this.y += this.vy * dt;
        if (this.y > mapPixelHeight + 32) {
          this.state = 'gone';
          this.stateT = 0;
          this.solidTop = false;
        }
        break;
      case 'gone':
        if (this.stateT >= RESPAWN_TIME) {
          this.state = 'idle';
          this.x = this.prevX = this.homeX;
          this.y = this.prevY = this.homeY;
          this.solidTop = true;
          this.riderT = 0;
        }
        break;
    }
  }

  /** Visual shake offset while a falling platform is about to drop. */
  get shake() {
    return this.state === 'shaking' ? (Math.floor(this.stateT * 30) % 2 ? 1 : -1) : 0;
  }
}

export class Spring {
  constructor(def) {
    this.w = TILE;
    this.h = 12;
    this.x = def.x * TILE;
    this.y = (def.y + 1) * TILE - this.h;
    this.prevX = this.x;
    this.prevY = this.y;
    this.spring = true;
    this.solidTop = true;
    this.squashT = 0;
  }

  update(dt) {
    if (this.squashT > 0) this.squashT = Math.max(0, this.squashT - dt);
  }
}
