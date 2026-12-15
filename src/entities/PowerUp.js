import { TILE } from '../engine/constants.js';
import { moveBody } from '../engine/Collision.js';

/**
 * Collectible items that pop out of gem blocks. After emerging they drift
 * sideways and fall (hearts float down gently), bouncing off walls, so they
 * can always be collected from the ground.
 *  heart - restores one heart (Phase 1)
 *  life  - extra life badge (Phase 1)
 * Phase 2 adds: growth, projectile, golden cape, invincibility star, speed.
 */
export const ITEM_KINDS = {
  heart: { w: 12, h: 11, speed: 38, gravity: 500, maxFall: 70 },
  life: { w: 14, h: 14, speed: 62, gravity: 900, maxFall: 360 },
};

export class PowerUp {
  constructor(kind, tx, ty, dir = 1) {
    const k = ITEM_KINDS[kind];
    if (!k) throw new Error(`Unknown item kind: ${kind}`);
    this.kind = kind;
    this.cfg = k;
    this.w = k.w;
    this.h = k.h;
    this.x = tx * TILE + (TILE - k.w) / 2;
    this.startY = ty * TILE + (TILE - k.h);
    this.y = this.startY;
    this.prevX = this.x;
    this.prevY = this.y;
    this.vx = 0;
    this.vy = 0;
    this.dir = dir;
    this.riseT = 0; // emerging from the block (0..1)
    this.t = 0;
    this.collected = false;
    this.onGround = false;
  }

  update(dt, map) {
    this.prevX = this.x;
    this.prevY = this.y;
    this.t += dt;
    if (this.riseT < 1) {
      this.riseT = Math.min(1, this.riseT + dt * 2.5);
      this.y = this.startY - (TILE - 0.01) * this.riseT;
      if (this.riseT >= 1) this.y = this.startY - TILE;
      return;
    }
    if (!map) return;
    this.vx = this.dir * this.cfg.speed;
    this.vy = Math.min(this.vy + this.cfg.gravity * dt, this.cfg.maxFall);
    moveBody(this, map, dt, { cornerCorrection: false, revealHidden: false });
    if (this.hitWall) this.dir = -this.hitWall;
    if (this.y > map.pixelHeight + 32) this.collected = true; // fell away
  }

  get collectable() {
    return this.riseT >= 0.6 && !this.collected;
  }
}
