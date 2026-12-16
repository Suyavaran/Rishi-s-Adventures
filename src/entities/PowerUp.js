import { TILE } from '../engine/constants.js';
import { moveBody } from '../engine/Collision.js';

/**
 * Collectible items that pop out of gem blocks. After emerging they drift
 * sideways and fall (hearts float down gently), bouncing off walls, so they
 * can always be collected from the ground.
 *  heart  - restores one heart
 *  life   - extra life badge
 *  growth - Growth Sprout: Rishi grows sturdier (absorbs one hit) + 1 heart
 *  spark  - Spark Flower: throw bouncing star-sparks with RUN. Stays put.
 *  cape   - Golden Leaf: the golden cape (glide, mid-air twirl). Sways down.
 *  star   - Shine Star: invincible for a while. Bounces along.
 *  speed  - Zoom Shoes: faster running for a while.
 */
export const ITEM_KINDS = {
  heart: { w: 12, h: 11, speed: 38, gravity: 500, maxFall: 70 },
  life: { w: 14, h: 14, speed: 62, gravity: 900, maxFall: 360 },
  growth: { w: 14, h: 14, speed: 55, gravity: 900, maxFall: 360 },
  spark: { w: 14, h: 15, speed: 0, gravity: 900, maxFall: 360 },
  cape: { w: 14, h: 12, speed: 0, gravity: 220, maxFall: 38, sway: 46, popVy: -150 },
  star: { w: 14, h: 14, speed: 70, gravity: 900, maxFall: 360, bounceVy: -270 },
  speed: { w: 14, h: 13, speed: 70, gravity: 900, maxFall: 360 },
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
      if (this.riseT >= 1) {
        this.y = this.startY - TILE;
        if (this.cfg.popVy) this.vy = this.cfg.popVy;
      }
      return;
    }
    if (!map) return;
    const k = this.cfg;
    this.vx = k.sway ? Math.cos(this.t * 3) * k.sway : this.dir * k.speed;
    this.vy = Math.min(this.vy + k.gravity * dt, k.maxFall);
    moveBody(this, map, dt, { cornerCorrection: false, revealHidden: false, noSnap: true });
    if (this.hitWall && !k.sway) this.dir = -this.hitWall;
    if (this.onGround && k.bounceVy) {
      this.vy = k.bounceVy;
      this.onGround = false;
    }
    if (this.y > map.pixelHeight + 32) this.collected = true; // fell away
  }

  get collectable() {
    return this.riseT >= 0.6 && !this.collected;
  }
}
