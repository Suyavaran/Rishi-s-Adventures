import { moveBody } from '../engine/Collision.js';

/**
 * Projectiles.
 *  spark - Rishi's projectile power-up: a bouncing star-spark that defeats
 *          enemies. Thrown with the RUN button.
 *  acorn - thrown in an arc by nutlings; hurts Rishi, breaks on the ground.
 *  wave  - a shockwave the boss sends along the ground when it lands; it
 *          slides until it hits a wall. Jump over it. Sparks cannot stop it.
 *  Phase 4 boss attacks:
 *  rock      - falls from the ceiling and shatters on the ground
 *  bubble    - drifts slowly (passes through walls); a spark pops it
 *  fireball  - flies straight; breaks on walls; sparks cannot stop it
 *  bolt      - lightning: drops straight down fast
 *  snowball  - rolls along the ground, a little bouncy
 *  sandball  - lobbed in an arc, breaks on the ground
 */
export const PROJECTILE_KINDS = {
  spark: { w: 8, h: 8, gravity: 1000, maxFall: 380, bounceVy: -210, life: 1.6, friendly: true },
  acorn: { w: 8, h: 8, gravity: 700, maxFall: 360, bounceVy: 0, life: 3, friendly: false },
  wave: { w: 12, h: 10, gravity: 900, maxFall: 400, bounceVy: 0, life: 3.5, friendly: false, slides: true, sturdy: true },
  rock: { w: 12, h: 12, gravity: 700, maxFall: 330, bounceVy: 0, life: 4, friendly: false, sturdy: true },
  bubble: { w: 12, h: 12, gravity: 0, maxFall: 0, bounceVy: 0, life: 4.5, friendly: false, ghost: true },
  fireball: { w: 10, h: 10, gravity: 0, maxFall: 0, bounceVy: 0, life: 3, friendly: false, sturdy: true },
  bolt: { w: 8, h: 16, gravity: 0, maxFall: 600, bounceVy: 0, life: 2, friendly: false, sturdy: true },
  snowball: { w: 12, h: 12, gravity: 900, maxFall: 400, bounceVy: -120, life: 4, friendly: false, rolls: true },
  sandball: { w: 10, h: 10, gravity: 650, maxFall: 360, bounceVy: 0, life: 3, friendly: false },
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
    if (k.ghost) {
      // drifts through everything (bubbles): slowly homes vertically
      this.x += this.vx * dt;
      this.y += this.vy * dt + Math.sin(this.t * 6) * 0.4;
      if (this.t >= k.life) this.alive = false;
      return;
    }
    if (k.gravity) this.vy = Math.min(this.vy + k.gravity * dt, k.maxFall);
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
      } else if (k.rolls) {
        this.vx = vx;
        this.vy = this.bounced ? 0 : k.bounceVy;
        this.bounced = true;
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
