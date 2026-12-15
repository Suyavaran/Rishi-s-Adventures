import { moveBody } from '../engine/Collision.js';

/**
 * Projectiles.
 *  spark - Rishi's projectile power-up: a bouncing star-spark that defeats
 *          enemies. Thrown with the RUN button.
 *  acorn - thrown in an arc by nutlings; hurts Rishi, breaks on the ground.
 *  wave  - a shockwave the boss sends along the ground when it lands; it
 *          slides until it hits a wall. Jump over it. Sparks cannot stop it.
 */
export const PROJECTILE_KINDS = {
  spark: { w: 8, h: 8, gravity: 1000, maxFall: 380, bounceVy: -210, life: 1.6, friendly: true },
  acorn: { w: 8, h: 8, gravity: 700, maxFall: 360, bounceVy: 0, life: 3, friendly: false },
  wave: { w: 12, h: 10, gravity: 900, maxFall: 400, bounceVy: 0, life: 3.5, friendly: false, slides: true, sturdy: true },
};

export class Projectile {
  constructor(kind, x, y, vx, vy) {
    const k = PROJECTILE_KINDS[kind];
    if (!k) throw new Error(`Unknown projectile: ${kind}`);
    this.kind = kind;
    this.cfg = k;
    this.friendly = k.friendly;
    this.w = k.w;
    this.h = k.h;
    this.x = x - k.w / 2;
    this.y = y - k.h / 2;
    this.prevX = this.x;
    this.prevY = this.y;
    this.vx = vx;
    this.vy = vy;
    this.t = 0;
    this.alive = true;
    this.onGround = false;
    this.diedOnGround = false;
  }

  get cx() {
    return this.x + this.w / 2;
  }

  update(dt, map) {
    if (!this.alive) return;
    this.prevX = this.x;
    this.prevY = this.y;
    this.t += dt;
    const k = this.cfg;
    const vx = this.vx;
    this.vy = Math.min(this.vy + k.gravity * dt, k.maxFall);
    this.onGround = false;
    moveBody(this, map, dt, { cornerCorrection: false, revealHidden: false, noSnap: true });
    if (this.hitWall) {
      this.alive = false;
      return;
    }
    if (this.onGround) {
      if (k.slides) {
        this.vx = vx;
        this.vy = 0;
      } else if (k.bounceVy) {
        this.vy = k.bounceVy;
        this.vx = vx;
        this.onGround = false;
      } else {
        this.alive = false;
        this.diedOnGround = true;
        return;
      }
    }
    if (this.hitCeiling) this.vy = Math.abs(this.vy) * 0.3;
    if (this.t >= k.life || this.y > map.pixelHeight + 16) this.alive = false;
  }
}
